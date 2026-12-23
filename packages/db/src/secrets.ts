import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto"

export type EncryptedSecrets = {
  v: 1
  alg: "aes-256-gcm"
  iv: string
  tag: string
  data: string
}

function getKey(): Buffer {
  const secret = process.env.CREDENTIALS_ENCRYPTION_KEY
  if (!secret || secret.length < 32) {
    throw new Error(
      "CREDENTIALS_ENCRYPTION_KEY must be set to at least 32 characters"
    )
  }
  return createHash("sha256").update(secret).digest()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function isEncryptedSecrets(
  stored: unknown
): stored is EncryptedSecrets {
  return (
    isRecord(stored) &&
    stored.v === 1 &&
    stored.alg === "aes-256-gcm" &&
    typeof stored.iv === "string" &&
    typeof stored.tag === "string" &&
    typeof stored.data === "string"
  )
}

export function encryptSecrets(
  values: Record<string, string>
): EncryptedSecrets {
  const key = getKey()
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const data = Buffer.concat([
    cipher.update(JSON.stringify(values), "utf8"),
    cipher.final(),
  ])
  return {
    v: 1,
    alg: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: data.toString("base64"),
  }
}

export function decryptSecrets(stored: unknown): Record<string, string> {
  if (isEncryptedSecrets(stored)) {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      getKey(),
      Buffer.from(stored.iv, "base64")
    )
    decipher.setAuthTag(Buffer.from(stored.tag, "base64"))
    const plain = Buffer.concat([
      decipher.update(Buffer.from(stored.data, "base64")),
      decipher.final(),
    ]).toString("utf8")
    const parsed: unknown = JSON.parse(plain)
    return isRecord(parsed) ? stringEntries(parsed) : {}
  }
  throw new Error("Credential config is not encrypted")
}

function stringEntries(obj: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string") out[k] = v
  }
  return out
}
