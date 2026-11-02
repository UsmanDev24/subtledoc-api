import { Hono } from "hono";
import { auth } from "../../lib/auth";
import { sValidator } from "@hono/standard-validator";
import { UsersService } from "./users.service";
import {
  userAvatarUpdateSchema,
} from "./users.schema";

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
    return c.redirect(redirectURL, 302);
  })
  .post("/me/avatar", sValidator("form", userAvatarUpdateSchema), async (c) => {
    const form = c.req.valid("form");
    const userId = c.get("user").id;
    const avatar = await userSvc.updateAvatar(userId, form.avatar);
    return c.json(avatar);
  });


export { users as usersRoutes };
