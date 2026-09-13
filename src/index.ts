
import app from "./app.js";

const server = Bun.serve({
  fetch: app.fetch,
  port: Number(process.env.PORT!) || 3000
})


console.log(`🚀 Server is listening at ${server.url}`);