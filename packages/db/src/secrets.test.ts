import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { decryptSecrets, encryptSecrets, isEncryptedSecrets } from "./secrets"

const KEY = "k".repeat(40)
const original = process.env.CREDENTIALS_ENCRYPTION_KEY

beforeEach(() => {
  process.env.CREDENTIALS_ENCRYPTION_KEY = KEY
})
afterEach(() => {
  if (original === undefined) delete process.env.CREDENTIALS_ENCRYPTION_KEY
  else process.env.CREDENTIALS_ENCRYPTION_KEY = original
})

describe("secrets", () => {
  test("round-trips", () => {
    const values = { apiKey: "private-test-key", token: "xyz" }
    const enc = encryptSecrets(values)
    expect(isEncryptedSecrets(enc)).toBe(true)
    expect(JSON.stringify(enc)).not.toContain(values.apiKey)
    expect(decryptSecrets(enc)).toEqual(values)
  })

  test("rejects plaintext configs", () => {
    expect(() => decryptSecrets({ a: "1" })).toThrow(
      "Credential config is not encrypted"
    )
    expect(() => decryptSecrets(null)).toThrow(
      "Credential config is not encrypted"
    )
    expect(() => decryptSecrets([1])).toThrow()
  })

  test("tampered data throws", () => {
    const enc = encryptSecrets({ a: "1" })
    const data = Buffer.from(enc.data, "base64")
    data[0] = (data[0] ?? 0) ^ 1
    expect(() =>
      decryptSecrets({ ...enc, data: data.toString("base64") })
    ).toThrow()
  })

  test("wrong key throws", () => {
    const enc = encryptSecrets({ a: "1" })
    process.env.CREDENTIALS_ENCRYPTION_KEY = "z".repeat(40)
    expect(() => decryptSecrets(enc)).toThrow()
  })

  test("missing or short key throws", () => {
    delete process.env.CREDENTIALS_ENCRYPTION_KEY
    expect(() => encryptSecrets({ a: "1" })).toThrow(
      "CREDENTIALS_ENCRYPTION_KEY must be set to at least 32 characters"
    )
    process.env.CREDENTIALS_ENCRYPTION_KEY = "short"
    expect(() => encryptSecrets({ a: "1" })).toThrow()
  })

  test("uses a fresh IV each time", () => {
    const a = encryptSecrets({ a: "1" })
    const b = encryptSecrets({ a: "1" })
    expect(a.iv).not.toBe(b.iv)
    expect(a.data).not.toBe(b.data)
  })
})
