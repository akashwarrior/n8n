import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createSafeFetch } from "./safe-fetch"

const BLOCKED = /private or internal network/
const strict = createSafeFetch({ allowPrivate: false, timeoutMs: 5000 })

describe("blocked targets", () => {
  for (const url of [
    "http://127.0.0.1",
    "http://localhost",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]",
    "http://[::ffff:127.0.0.1]",
    "http://[64:ff9b::127.0.0.1]",
    "http://[fe80::1]",
    "http://[100::1]",
    "http://[fec0::1]",
    "http://10.0.0.1",
    "http://100.64.0.1",
  ]) {
    test(url, async () => {
      await expect(strict(url)).rejects.toThrow(BLOCKED)
    })
  }

  test("mixed lookup results block", async () => {
    const f = createSafeFetch({
      allowPrivate: false,
      timeoutMs: 5000,
      lookup: async () => ["93.184.216.34", "10.0.0.5"],
    })
    await expect(f("http://mixed.test")).rejects.toThrow(BLOCKED)
  })

  test("ipv6 link-local with zone id blocks", async () => {
    const f = createSafeFetch({
      allowPrivate: false,
      timeoutMs: 5000,
      lookup: async () => ["fe80::1%eth0"],
    })
    await expect(f("http://linklocal.test")).rejects.toThrow(BLOCKED)
  })

  test("non-http protocol", async () => {
    await expect(strict("ftp://example.com")).rejects.toThrow()
  })
})

describe("redirects", () => {
  let server: ReturnType<typeof Bun.serve>
  let base: string

  beforeAll(() => {
    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        const u = new URL(req.url)
        if (u.pathname.startsWith("/hop/")) {
          const n = Number(u.pathname.split("/")[2])
          return n <= 0
            ? new Response("final")
            : new Response(null, {
                status: 302,
                headers: { location: `/hop/${n - 1}` },
              })
        }
        if (u.pathname === "/redirect") {
          return new Response(null, {
            status: 302,
            headers: { location: "/landed" },
          })
        }
        if (u.pathname === "/post") {
          return new Response(null, {
            status: 303,
            headers: { location: "/landed" },
          })
        }
        if (u.pathname === "/landed") {
          return new Response(`${req.method}:${await req.text()}`, {
            headers: { "x-request-method": req.method },
          })
        }
        return new Response("ok")
      },
    })
    base = `http://127.0.0.1:${server.port}`
  })
  afterAll(() => server.stop(true))

  const open = () => createSafeFetch({ allowPrivate: true, timeoutMs: 5000 })

  test("follows a 302 chain", async () => {
    const res = await open()(`${base}/hop/3`)
    expect(await res.text()).toBe("final")
  })

  test("too many redirects", async () => {
    await expect(open()(`${base}/hop/6`)).rejects.toThrow("Too many redirects")
  })

  test("303 after POST becomes GET without body", async () => {
    const res = await open()(`${base}/post`, {
      method: "POST",
      body: "payload",
    })
    expect(await res.text()).toBe("GET:")
  })

  test("302 retains a PUT body and 303 preserves HEAD", async () => {
    const res = await open()(`${base}/redirect`, {
      method: "PUT",
      body: "update",
    })
    expect(await res.text()).toBe("PUT:update")
    const head = await open()(`${base}/post`, { method: "HEAD" })
    expect(head.headers.get("x-request-method")).toBe("HEAD")
  })

  test("redirect target is re-validated", async () => {
    const original = globalThis.fetch
    globalThis.fetch = (async () =>
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1/" },
      })) as unknown as typeof fetch
    try {
      const f = createSafeFetch({
        allowPrivate: false,
        timeoutMs: 5000,
        lookup: async () => ["93.184.216.34"],
      })
      await expect(f("http://public.test/")).rejects.toThrow(BLOCKED)
    } finally {
      globalThis.fetch = original
    }
  })

  test("cross-origin redirect strips authorization and cookie headers", async () => {
    const original = globalThis.fetch
    const seenHeaders: Headers[] = []
    let call = 0
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      seenHeaders.push(new Headers(init?.headers))
      if (call++ === 0) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://other.test/next" },
        })
      }
      return new Response("ok")
    }) as unknown as typeof fetch
    try {
      const f = createSafeFetch({
        allowPrivate: false,
        timeoutMs: 5000,
        lookup: async () => ["93.184.216.34"],
        credentialHeader: "X-Tenant",
      })
      await f("https://origin.test/", {
        headers: {
          authorization: "Bearer secret",
          cookie: "sid=1",
          "x-api-key": "k_secret",
          "x-goog-api-key": "g_secret",
          "x-custom-token": "t_secret",
          "x-webhook-secret": "w_secret",
          "x-tenant": "custom credential",
          "x-keep": "yes",
        },
      })
      expect(seenHeaders[0]!.get("authorization")).toBe("Bearer secret")
      expect(seenHeaders[1]!.get("authorization")).toBeNull()
      expect(seenHeaders[1]!.get("cookie")).toBeNull()
      expect(seenHeaders[1]!.get("x-api-key")).toBeNull()
      expect(seenHeaders[1]!.get("x-goog-api-key")).toBeNull()
      expect(seenHeaders[1]!.get("x-custom-token")).toBeNull()
      expect(seenHeaders[1]!.get("x-webhook-secret")).toBeNull()
      expect(seenHeaders[1]!.get("x-tenant")).toBeNull()
      expect(seenHeaders[1]!.get("x-keep")).toBe("yes")
    } finally {
      globalThis.fetch = original
    }
  })
})
