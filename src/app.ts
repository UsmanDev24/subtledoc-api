import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./utils/auth";

const ALLOWED_ORIGINS = process.env.CORS_ORIGINS!.split(",");

const app = new Hono<{
	Variables: {
		user: typeof auth.$Infer.Session.user | null;
		session: typeof auth.$Infer.Session.session | null
	}
}>();
app.use(logger());

app.use("*", cors({
  origin: (origin) => (ALLOWED_ORIGINS.includes(origin) ? origin : null), // replace with your origin
    exposeHeaders: ["Content-Length"],
    maxAge: 366000,
    credentials: true,
}))

app.use(
  "/api/v1/auth/*",
  cors({
    origin: (origin) => (ALLOWED_ORIGINS.includes(origin) ? origin : null), // replace with your origin
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["POST", "GET", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
    credentials: true,
  }),
);

app.use("*", async (c, next) => {
	const session = await auth.api.getSession({ headers: c.req.raw.headers });
  	if (!session) {
    	c.set("user", null);
    	c.set("session", null);
    	await next();
        return;
  	}
  	c.set("user", session.user);
  	c.set("session", session.session);
  	await next();
});

app.on(["POST", "GET"], "/api/v1/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

app.get("/", async (c) => {
  return c.json({
    user: c.get("user"),
    session: c.get("session")
  })
})
export default app;
