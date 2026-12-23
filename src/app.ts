import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./lib/auth";
import { HTTPException } from "hono/http-exception";
import { AppError, NotFoundError, BodyLimitError } from "./utils/custom-errors";
import { DocRoutes } from "./modules/docs/doc.routes";
import { TagsRoutes } from "./modules/tags/tags.routes";
import { usersRoutes } from "./modules/users/users.routes";
import debug from "debug";
import { preAuth, UserKeysRoutes } from "./modules/keys/keys.routes";
import { bodyLimit } from "hono/body-limit";
import { filesRoutes } from "./modules/files/files.routes";

const ALLOWED_ORIGINS = process.env.CORS_ORIGINS!.split(",");
const log = debug("app:routes");
log.color = "4";

const app = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user | null;
    session: typeof auth.$Infer.Session.session | null;
  };
}>();

if (process.env.HONO_LOGGER === "true") app.use(logger());
app.use(
  bodyLimit({
    maxSize: 1024 * 1024 * 128,
    onError: (c) => {
      throw new BodyLimitError()
    },
  }),
);
app.use(
  "*",
  cors({
    origin: (origin) => (ALLOWED_ORIGINS.includes(origin) ? origin : null), // replace with your origin
    exposeHeaders: ["Content-Length"],
    maxAge: 366000,
    credentials: true,
  }),
);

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

app.route("/api/v1/pre-auth", preAuth);

app.on(["POST", "GET"], "/api/v1/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

app.get("/", async (c) => {
  return c.json({
    user: c.get("user"),
    session: c.get("session"),
  });
});

app.use(async (c, next) => {
  const user = c.get("user");
  if (!user) throw new NotFoundError();
  await next();
});

app.route("/api/v1/docs", DocRoutes);
app.route("/api/v1/tags", TagsRoutes);
app.route("/api/v1/users", usersRoutes);
app.route("/api/v1/keys", UserKeysRoutes);
app.route("/api/v1/files", filesRoutes);

app.onError(async (err, c) => {
  console.error(err.message);
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  if (err instanceof AppError) {
    return c.json(
      {
        success: false,
        error: {
          message: err.message,
          statusCode: err.statusCode,
          errorCode: err.errorCode,
        },
      },
      err.statusCode,
    );
  }
  if (process.env.NODE_ENV === "production")
    return c.json(
      {
        success: false,
        err: {
          message: "Internal Server Error",
          statusCode: 500,
        },
      },
      500,
    );
  else return c.json(err);
});

export default app;
type appType = typeof app;
export { app as honoApp, appType };
