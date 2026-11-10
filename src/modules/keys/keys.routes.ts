import { Hono } from "hono";
import { auth } from "../../lib/auth";
import { sValidator } from "@hono/standard-validator";

import { UserKeysService } from "./keys.service";
import { keysInsertSchema, preloginSchema } from "./keys.schema";

const userKeys = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();

const userKeySvc = new UserKeysService();

userKeys
  .get("/me", async (c) => {
    const user = c.get("user");
    const keys = await userKeySvc.getUserKeys(user.id);
    return c.json(keys ?? {});
  })
  .post("/me", sValidator("json", keysInsertSchema), async (c) => {
    const user = c.get("user");
    const data = c.req.valid("json");
    data.userId = user.id;
    const usersKeys = await userKeySvc.insertUserKeys(data);
    return c.json(usersKeys);
  });

const preAuth = new Hono();

preAuth.post("/", sValidator("json", preloginSchema), async (c) => {
  const { email } = c.req.valid("json");
  const version = await userKeySvc.getKdfVersion(email);
  return c.json(version);
});

export {preAuth, userKeys as UserKeysRoutes}