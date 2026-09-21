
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

redis.on("ready", () => {
  console.log('Redis Ready!');
});


const CACHE_ENABLED = process.env.CACHE_ENABLED === "true";
if (CACHE_ENABLED) await redis.connect()


