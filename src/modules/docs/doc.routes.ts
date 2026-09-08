import { Hono } from "hono";
import { sValidator } from "@hono/standard-validator";
import { DocsService } from "./doc.service";
import {
  docDocumentInsertSchema,
  docFileParamSchema,
  docIdParamSchema,
  docImageInsertSchema,
  docPatchQuerySchema,
  docSnapParamSchema,
  docWithTagsInsertSchema,
  docWithTagsUpdateSchema,
} from "./doc.schema";
import * as v from "valibot";
import { auth } from "../../lib/auth";

const docSvc = new DocsService();
const docs = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user;
    session: typeof auth.$Infer.Session.session;
  };
}>();

docs
  .get("/", async (c) => {
    const userId = c.get("user").id;
    const docs = await docSvc.getAllPreviews(userId);
    return c.json(docs);
  })
  .post("/", sValidator("json", docWithTagsInsertSchema), async (c) => {
    const data = c.req.valid("json");
    data.authorId = c.get("user").id;
    const doc = await docSvc.createWithTags(data);
    return c.json(doc);
  });

docs
  .get("/:docId", sValidator("param", docIdParamSchema), async (c) => {
    const param = c.req.valid("param");
    const userId = c.get("user").id;
    const docWithTags = await docSvc.getComplete(userId, param.docId);
    return c.json(docWithTags);
  })
  .patch(
    "/:docId",
    sValidator("param", docIdParamSchema),
    sValidator("json", docWithTagsUpdateSchema),
    sValidator("query", docPatchQuerySchema),
    async (c) => {
      const data = c.req.valid("json");
      const param = c.req.valid("param");
      const { withTags, backup } = c.req.valid("query");
      const userId = c.get("user").id;
      data.authorId = userId;
      data.id = param.docId;
      if (!data.tags && !backup) return c.json(await docSvc.update(data));
      const updatedDoc = await docSvc.updateWithTags(data, backup);
      return c.json(updatedDoc);
    },
  )
  .delete("/:docId", sValidator("param", docIdParamSchema), async (c) => {
    const param = c.req.valid("param");
    const userId = c.get("user").id;
    const deletedDoc = await docSvc.destroy(userId, param.docId);
    return c.json(deletedDoc);
  });

docs
  .get(
    "/:docId/files/images/:fileKey",
    sValidator("param", docFileParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user")?.id;
      const redirectURL = await docSvc.getFileUrl(
        userId,
        param.docId,
        param.fileKey,
      );
      c.header("Cache-Control", "public, max-age=3000");
      return c.redirect(redirectURL, 302);
    },
  )
  .get(
    "/:docId/files/documents/:fileKey",
    sValidator("param", docFileParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user")?.id;
      const redirectURL = await docSvc.getFileUrl(
        userId,
        param.docId,
        param.fileKey,
      );
      c.header("Cache-Control", "public, max-age=3000");
      return c.redirect(redirectURL, 302);
    },
  )

  .post(
    "/:docId/files/documents",
    sValidator("param", docIdParamSchema),
    sValidator("form", docDocumentInsertSchema),
    async (c) => {
      const data = c.req.valid("form");
      const param = c.req.valid("param");
      const userId = c.get("user").id;
      const result = await docSvc.attachFile({
        docId: param.docId,
        ownerId: userId,
        remark: data.remark,
        name: data.file.name,
        size: data.file.size,
        type: data.file.type,
        file: data.file,
      });
      return c.json(result);
    },
  )
  .post(
    "/:docId/files/images",
    sValidator("param", docIdParamSchema),
    sValidator("form", docImageInsertSchema),
    async (c) => {
      const data = c.req.valid("form");
      const param = c.req.valid("param");
      const userId = c.get("user").id;
      const result = await docSvc.attachFile({
        docId: param.docId,
        ownerId: userId,
        remark: data.remark,
        name: data.file.name,
        size: data.file.size,
        type: data.file.type,
        file: data.file,
      });
      return c.json(result);
    },
  )
  .post(
    "/:docId/files/:fileKey/detach",
    sValidator("param", docFileParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user")?.id;

      await docSvc.dettachFile(userId, param.docId, param.fileKey);
      return c.json({
        success: true,
      });
    },
  )
  .delete(
    "/:docId/files/:fileKey",
    sValidator("param", docFileParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user")?.id;

      await docSvc.deleteFile(userId, param.docId, param.fileKey);
      return c.json({
        success: true,
      });
    },
  );

docs
  .get(
    "/:docId/snaps",
    sValidator(
      "query",
      v.object({
        offset: v.optional(v.pipe(v.string(), v.toNumber())),
        limit: v.optional(v.pipe(v.string(), v.toNumber())),
      }),
    ),
    sValidator("param", docIdParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const query = c.req.valid("query");
      const userId = c.get("user").id;
      const docSnap = await docSvc.getAllSnaps(
        userId,
        param.docId,
        query.limit,
        query.offset,
      );
      return c.json(docSnap);
    },
  )
  .post("/:docId/snaps", sValidator("param", docIdParamSchema), async (c) => {
    const param = c.req.valid("param");
    const userId = c.get("user").id;
    const docSnap = await docSvc.createSnap(userId, param.docId);
    return c.json(docSnap);
  })
  .get(
    "/:docId/snaps/:snapId",
    sValidator("param", docSnapParamSchema),
    async (c) => {
      const param = c.req.valid("param");
      const userId = c.get("user").id;
      const docSnap = await docSvc.getSnap(userId, param.docId, param.snapId);
      return c.json(docSnap);
    },
  )

  .post(
    "/:docId/snaps/:snapId/restore",
    sValidator(
      "query",
      v.object({
        backup: v.optional(v.pipe(v.string(), v.toBoolean())),
      }),
    ),
    sValidator("param", docSnapParamSchema),
    async (c) => {
      const query = c.req.valid("query");
      const param = c.req.valid("param");
      const userId = c.get("user").id;
      const docSnap = await docSvc.restoreSnap(
        userId,
        param.docId,
        param.snapId,
        query.backup,
      );
      return c.json(docSnap);
    },
  );

export { docs as DocRoutes };
