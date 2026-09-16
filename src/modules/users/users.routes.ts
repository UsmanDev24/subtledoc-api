import { Hono } from "hono";
import { auth } from "../../lib/auth";
import { sValidator } from "@hono/standard-validator";
import { UsersService } from "./users.service";
import { preloginSchema, userKeysInsertSchema, userKeysUpdateSchema } from "./users.schema";

const users = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();
const userSvc = new UsersService();

users
  .get("/me/keys", async (c) => {
    const user = c.get("user");
    const keys = await userSvc.getUserKeys(user.id);
    return c.json(keys ?? {});
  })
  .post(
    "/me/keys",
    sValidator("json", userKeysInsertSchema),
    async (c) => {
      const user = c.get("user");
      const data = c.req.valid("json");
      data.userId = user.id
      const usersKeys = await userSvc.insertUserKeys(data);
      return c.json(usersKeys)
    },
  );

const preAuth = new Hono();

preAuth.post("/", sValidator( "json",  preloginSchema) , async c => {
  const {email}  = c.req.valid("json")
  const salt = await userSvc.getKdfSalt(email);
  return c.json(salt);
})

export { users as usersRoutes, preAuth };
