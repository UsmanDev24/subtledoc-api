import { Hono } from "hono";
import { auth } from "../../lib/auth";
import { sValidator } from "@hono/standard-validator";
import { UsersService } from "./users.service";
import {
  setPasswordSchema,
  userAvatarUpdateSchema,
  verifyPasswordSchema,
} from "./users.schema";
import { getUserUsage } from "../usage/usage.service";

const users = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();
const userSvc = new UsersService();

users
  .get("/me/avatar/:avatarId?", async (c) => {
    const user = c.get("user");
    const avatarId = c.req.param().avatarId;
    const redirectURL = await userSvc.getAvatarUrl(user.id, avatarId);
    c.header("Cache-Control", "private, max-age=300");
    return c.redirect(redirectURL, 302);
  })
  .get("/:id/avatar/:avatarId?", async (c) => {
    const userId = c.req.param().id;
    const avatarId = c.req.param().avatarId;
    const redirectURL = await userSvc.getAvatarUrl(userId, avatarId);
    c.header("Cache-Control", "private, max-age=300");
    const res = await fetch(redirectURL);
    return res;
  })
  .post("/me/avatar", sValidator("form", userAvatarUpdateSchema), async (c) => {
    const form = c.req.valid("form");
    const userId = c.get("user").id;
    const avatar = await userSvc.updateAvatar(userId, form.avatar);
    return c.json(avatar);
  });

users
  .post(
    "/me/set-password",
    sValidator("json", setPasswordSchema),
    async (c) => {
      const { newPassword } = c.req.valid("json");
      const result = await auth.api.setPassword({
        body: {
          newPassword,
        },
        headers: c.req.raw.headers, // headers containing the user's session token
      });
      return c.json({
        success: result.status,
      });
    },
  )
  .post(
    "/me/verify-password",
    sValidator("json", verifyPasswordSchema),
    async (c) => {
      const { password } = c.req.valid("json");
      const result = await auth.api.verifyPassword({
        body: {
          password,
        },
        headers: c.req.raw.headers,
      });
      return c.json({
        success: result.status,
      });
    },
  );

users.get("/me/usage", async (c) => {
  const user = c.get("user");
  const usage = await getUserUsage(user.id);
  return c.json(usage);
});

export { users as usersRoutes };
