import { createClient } from "redis"

type RedisClient = ReturnType<typeof createClient>

const globalForRedis = globalThis as unknown as {
  __n8nRedis?: { client?: RedisClient; connecting?: Promise<RedisClient> }
}

async function connect(): Promise<RedisClient> {
  const client = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (retries) =>
        retries >= 5
          ? new Error("Redis reconnect attempts exhausted")
          : Math.min(200 * 2 ** retries, 2000),
    },
  })

  // node-redis throws unhandled 'error' events, which would take the server down.
  client.on("error", (error) => {
    console.error(
      "[redis]",
      error instanceof Error ? error.message : String(error)
    )
  })

  await client.connect()
  return client
}

export async function getRedis(): Promise<RedisClient> {
  const state = (globalForRedis.__n8nRedis ??= {})
  if (state.client?.isOpen) return state.client

  state.connecting ??= connect().finally(() => {
    state.connecting = undefined
  })
  state.client = await state.connecting
  return state.client
}
