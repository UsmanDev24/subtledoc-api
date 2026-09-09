import { Hono } from "hono";
import { auth } from "../../lib/auth";
import { sValidator } from "@hono/standard-validator";
import { TagsService } from "./tags.service";
import {
  tagInsertSechema,
  tagParamSchema,
  tagUpdateSchema,
} from "./tags.schema";

const tagsSvc = new TagsService();

const tags = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();

tags
  .get("/", async (c) => {
    const userId = c.get("user").id;
    const tags = await tagsSvc.getAll(userId);
    return c.json(tags);
  })
  .post("/", sValidator("json", tagInsertSechema), async (c) => {
    const { name, id } = c.req.valid("json");
    const userId = c.get("user").id;
    const tag = await tagsSvc.create({ authorId: userId, name, id });
    return c.json(tag);
  });

tags
  .get("/:tagId", sValidator("param", tagParamSchema), async (c) => {
    const { tagId } = c.req.valid("param");
    const userId = c.get("user").id;
    const tag = await tagsSvc.get(userId, tagId);
    return c.json(tag);
  })
  .patch(
    "/:tagId",
    sValidator("param", tagParamSchema),
    sValidator("json", tagUpdateSchema),
    async (c) => {
      const { tagId } = c.req.valid("param");
      const userId = c.get("user").id;
      const { name } = c.req.valid("json");
      const updated = await tagsSvc.updateName({
        id: tagId,
        authorId: userId,
        name,
      });
      return c.json(updated);
    },
  )
  .delete("/:tagId", sValidator("param", tagParamSchema), async (c) => {
    const { tagId } = c.req.valid("param");
    const userId = c.get("user").id;
    const deleted = await tagsSvc.destroy(userId, tagId);
    return c.json(deleted);
  });

tags.get("/:tagId/docs", sValidator("param", tagParamSchema), async (c) => {
  const { tagId } = c.req.valid("param");
  const userId = c.get("user").id;
  const tagWithDocs = await tagsSvc.getWithDocs(userId, tagId);
  return c.json(tagWithDocs);
});
export { tags as TagsRoutes };
