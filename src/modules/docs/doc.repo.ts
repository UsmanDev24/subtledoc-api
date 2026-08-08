import { and, eq } from "drizzle-orm";
import { type DBOrTx, db as defaultDb } from "../../db/drizzle";

import { docsTable, docsSnapsTable, docFilesTable } from "../../db/schema";
import {
  DocWithTags,
  Doc,
  DocInput,
  DocUpdateInput,
  DocFileInput,
  DocFile,
  DocSnapInput,
  DocSnap,
} from "./doc.schema";


export interface DocsRepo {
  find(authorId: string, id: string): Promise<Doc | null>;
  readWithTags(authorId: string, id: string): Promise<DocWithTags | null>;
  attachFile(input: DocFileInput): Promise<DocFile | null>;
  dettachFile({
    id,
    ownerId,
    docId,
  }: {
    id: string;
    ownerId: string;
    docId: string;
  }): Promise<DocFile | null>;
  createSnap({
    docId,
    content,
    remark,
    authorId,
  }: DocSnapInput): Promise<DocSnap | null>;
  restoreSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<Doc | null>;

  create({ title, content, remark, authorId }: DocInput): Promise<Doc | null>;
  update({
    id,
    title,
    content,
    remark,
    authorId,
  }: DocUpdateInput): Promise<Doc | null>;
  destroy(id: string, authorId: string): Promise<Doc | null>;
}

export class DocsRepository implements DocsRepo {
  constructor(private db: DBOrTx = defaultDb) {}

  async readAllWithTags(authorId: string) {
    const docs = await this.db.query.docsTable.findMany({
      where: {
        authorId,
      },
      with: {
        tags: {
          columns: {
            name: true,
          },
        },
      },
    });
    return docs;
  }
  async find(authorId: string, id: string): Promise<Doc | null> {
    const [doc] = await this.db
      .select()
      .from(docsTable)
      .where(and(eq(docsTable.authorId, authorId), eq(docsTable.id, id)));
    return doc ?? null;
  }

  async readWithTags(
    authorId: string,
    id: string,
  ): Promise<DocWithTags | null> {
    const doc = await this.db.query.docsTable.findFirst({
      where: {
        authorId: authorId,
        id: id,
      },
      with: { tags: true },
    });
    return doc ?? null;
  }

  async attachFile({
    ownerId,
    docId,
    type,
    size,
    mediaKey,
    name,
    remark,
  }: DocFileInput): Promise<DocFile | null> {
    const [newFile] = await this.db
      .insert(docFilesTable)
      .values({ ownerId, docId, mediaKey, name, remark, type, size })
      .returning();

    return newFile ?? null;
  }

  async dettachFile({
    id,
    ownerId,
    docId,
  }: {
    id: string;
    ownerId: string;
    docId: string;
  }): Promise<DocFile | null> {
    const [docFile] = await this.db
      .delete(docFilesTable)
      .where(
        and(
          eq(docFilesTable.id, id),
          eq(docFilesTable.ownerId, ownerId),
          eq(docFilesTable.docId, docId),
        ),
      )
      .returning();
    return docFile ?? null;
  }

  async createSnap({
    docId,
    content,
    remark,
    authorId,
  }: DocSnapInput): Promise<DocSnap | null> {
    const [newSnap] = await this.db
      .insert(docsSnapsTable)
      .values({
        authorId,
        docId,
        content,
        remark,
      })
      .returning();
    return newSnap;
  }

  async restoreSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<Doc | null> {
    const transaction = await this.db.transaction(async (tx) => {
      const [restoreFrom] = await tx
        .select()
        .from(docsSnapsTable)
        .where(
          and(
            eq(docsSnapsTable.id, snapId),
            eq(docsSnapsTable.docId, docId),
            eq(docsSnapsTable.authorId, authorId),
          ),
        );
      if (restoreFrom) {
        const [restored] = await tx
          .update(docsTable)
          .set({ content: restoreFrom.content, remark: restoreFrom.remark })
          .where(and(eq(docsTable.id, docId), eq(docsTable.authorId, authorId)))
          .returning();
        return restored;
      } else return null;
    });
    return transaction;
  }

  async create({
    title,
    content,
    remark,
    authorId,
  }: DocInput): Promise<Doc | null> {
    const [newDoc] = await this.db
      .insert(docsTable)
      .values({
        title,
        content,
        remark,
        authorId,
      })
      .returning();
    return newDoc;
  }

  async update({
    id,
    title,
    content,
    remark,
    authorId,
  }: DocUpdateInput): Promise<Doc | null> {
    const [updatedDoc] = await this.db
      .update(docsTable)
      .set({ title, content, remark })
      .where(and(eq(docsTable.authorId, authorId), eq(docsTable.id, id)))
      .returning();
    return updatedDoc ?? null;
  }

  async destroy(id: string, authorId: string): Promise<Doc | null> {
    const [doc] = await this.db
      .delete(docsTable)
      .where(and(eq(docsTable.id, id), eq(docsTable.authorId, authorId)))
      .returning();
    return doc ?? null;
  }
}
