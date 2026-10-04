import { lookup as dnsLookup } from "node:dns/promises"
import { BlockList, isIP } from "node:net"

export type SafeFetchOptions = {
  allowPrivate: boolean
  timeoutMs: number
  credentialHeader?: string
  maxRedirects?: number
  lookup?: (hostname: string) => Promise<string[]>
}

const BLOCKED_MESSAGE =
  "Requests to private or internal network addresses are blocked. Set EXECUTOR_ALLOW_PRIVATE_NETWORK=true to allow them."

const BLOCKED_NETS = new BlockList()
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  BLOCKED_NETS.addSubnet(address, prefix, "ipv4")
}
for (const [address, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["100::", 64],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
] as const) {
  BLOCKED_NETS.addSubnet(address, prefix, "ipv6")
}

function extractMappedIpv4(ipv6: string): string | null {
  const lower = ipv6.toLowerCase()
  if (!lower.startsWith("::ffff:")) return null
  const tail = lower.slice(7)
  if (isIP(tail) === 4) return tail
  const hexMatch = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (!hexMatch) return null
  const hi = parseInt(hexMatch[1]!, 16)
  const lo = parseInt(hexMatch[2]!, 16)
  return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`
}

function isBlockedAddress(ip: string): boolean {
  const clean = ip.split("%")[0]!
  const family = isIP(clean)
  if (family === 4) return BLOCKED_NETS.check(clean, "ipv4")
  if (family === 6) {
    const mapped = extractMappedIpv4(clean)
    if (mapped) return BLOCKED_NETS.check(mapped, "ipv4")
    return BLOCKED_NETS.check(clean, "ipv6")
  }
  return true
}

async function defaultLookup(hostname: string): Promise<string[]> {
  const records = await dnsLookup(hostname, { all: true, verbatim: true })
  return records.map((record) => record.address)
}

export function createSafeFetch(opts: SafeFetchOptions): typeof fetch {
  const maxRedirects = opts.maxRedirects ?? 5
  const lookup = opts.lookup ?? defaultLookup

  async function assertAllowed(url: URL): Promise<void> {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Only http and https URLs are allowed")
    }
    if (opts.allowPrivate) return
    const host = url.hostname.replace(/^\[|\]$/g, "")
    const addresses = isIP(host.split("%")[0]!) ? [host] : await lookup(host)
    if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
      throw new Error(BLOCKED_MESSAGE)
    }
  }

  const safeFetch = async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1]
  ): Promise<Response> => {
    const request =
      typeof input === "string" || input instanceof URL
        ? new Request(String(input), init)
        : new Request(input, init)
    let url = new URL(request.url)
    let method = request.method
    let body: ArrayBuffer | undefined =
      method === "GET" || method === "HEAD"
        ? undefined
        : await request.arrayBuffer()
    const headers = new Headers(request.headers)

    const timeout = AbortSignal.timeout(opts.timeoutMs)
    const signal = AbortSignal.any([request.signal, timeout])

    for (let hop = 0; ; hop++) {
      await assertAllowed(url)
      const response = await fetch(url, {
        method,
        headers,
        body,
        signal,
        redirect: "manual",
      })

      const location = response.headers.get("location")
      if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
        return response
      }
      await response.body?.cancel()
      if (hop >= maxRedirects) throw new Error("Too many redirects")
      const next = new URL(location, url)
      // Never forward credentials to a different origin.
      if (next.origin !== url.origin) {
        if (opts.credentialHeader) headers.delete(opts.credentialHeader)
        for (const name of [...headers.keys()]) {
          if (/authorization|cookie|token|secret|api[-_]?key/i.test(name)) {
            headers.delete(name)
          }
        }
      }
      url = next
      if (
        (response.status === 303 && method !== "GET" && method !== "HEAD") ||
        ((response.status === 301 || response.status === 302) &&
          method === "POST")
      ) {
        method = "GET"
        body = undefined
        headers.delete("content-type")
        headers.delete("content-length")
      }
    }
  }

  return safeFetch as typeof fetch
}
