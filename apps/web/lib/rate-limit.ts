import { getRedis } from "./redis"

type RateLimitResult = { ok: boolean; retryAfter: number }

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000)
  const bucket = `n8n:rl:${key}:${Math.floor(now / windowSeconds)}`

  const redis = await getRedis()
  const count = await redis.incr(bucket)
  if (count === 1) await redis.expire(bucket, windowSeconds * 2)

  return {
    ok: count <= limit,
    retryAfter: windowSeconds - (now % windowSeconds),
  }
}
