import { Hono } from "hono";
import { sValidator } from "@hono/standard-validator";
import { FilesService } from "./files.service";
import * as v from "valibot";
import { auth } from "../../lib/auth";
import {
  fileFormSchema,
  getFileParamSchema,
  linkFileParamSchema,
} from "./files.schema";

const filesSvc = new FilesService();
const files = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();

files
  .post("/", sValidator("form", fileFormSchema), async (c) => {
    const data = c.req.valid("form");
    const userId = c.get("user").id;
    const result = await filesSvc.createFile(userId, data);
    return c.json(result);
  })
  .post(
    "/:fileId/link/:docId",
    sValidator("param", linkFileParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user").id;
      const result = await filesSvc.linkDoc(userId, param.fileId, param.docId);
      return c.json(result);
    },
  );

files
  .get("/", async (c) => {
    const userId = c.get("user").id;
    const result = (await filesSvc.getALL(userId))
    return c.json(result);
  })
  .get("/:fileId", sValidator("param", getFileParamSchema), async (c) => {
    const param = c.req.valid("param");
    const userId = c.get("user").id;
    const result = await filesSvc.getFile(
      userId,
      param.fileId,
    );
    return c.json(result);
  });

files.delete('/:fileId', sValidator("param", getFileParamSchema), async (c) => {
    const param = c.req.valid("param");
    const userId = c.get("user").id;
    const result = await filesSvc.removeFile(
      userId,
      param.fileId,
    );
    return c.json(result);
  })

export { files as filesRoutes };
