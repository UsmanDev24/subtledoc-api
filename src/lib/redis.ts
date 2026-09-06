
import { createClient } from "redis";

export const redis = createClient({
  url: process.env.REDIS_URL,
});
redis.on("error", (err) => {
  console.error("Redis client error:", err);
});

redis.on("reconnecting", () => {
  console.warn("Redis reconnecting...");
});

await redis.connect()


