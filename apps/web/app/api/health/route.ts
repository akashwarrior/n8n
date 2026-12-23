import { NextResponse } from "next/server"
import { prisma } from "@n8n/db"
import { getRedis } from "@/lib/redis"

export const dynamic = "force-dynamic"

const HEARTBEAT_KEY = "n8n:executor:heartbeat"

export async function GET() {
  const [dbOk, redisResult] = await Promise.all([
    prisma.$queryRaw`SELECT 1`.then(
      () => true,
      () => false
    ),
    getRedis()
      .then(async (redis) => {
        await redis.ping()
        const heartbeat = await redis.get(HEARTBEAT_KEY).catch(() => null)
        return { redisOk: true, executorOk: Boolean(heartbeat) }
      })
      .catch(() => ({ redisOk: false, executorOk: false })),
  ])

  const healthy = dbOk && redisResult.redisOk
  return NextResponse.json(
    {
      status: healthy ? "ok" : "unavailable",
      database: dbOk ? "ok" : "unavailable",
      redis: redisResult.redisOk ? "ok" : "unavailable",
      executor: redisResult.executorOk ? "ok" : "unavailable",
    },
    { status: healthy ? 200 : 503 }
  )
}
