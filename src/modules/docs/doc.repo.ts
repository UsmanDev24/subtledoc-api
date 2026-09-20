import { and, eq, getColumns, inArray, sum } from "drizzle-orm";
import { type DBOrTx, db as defaultDb } from "../../db/drizzle";

import {
  docsTable,
  docsSnapsTable,
  docFilesTable,
  docsToTagsTable,
} from "../../db/schema";
import {
  DocWithTags,
  Doc,
  DocInput,
  DocUpdateInput,
  DocFileInput,
  DocFile,
  DocSnapInput,
  DocSnap,
  DocPreview,
  DocSnapPreview,
} from "./doc.schema";

export interface DocsRepo {
  findAllPreviews(authorId: string): Promise<DocPreview[]>;
  findPreview(authorId: string, id: string): Promise<DocPreview | null>;
  existsById(id: string, authorId: string): Promise<boolean>;
  find(authorId: string, id: string): Promise<Doc | null>;
  findComplete(authorId: string, id: string): Promise<DocWithTags | null>;
  attachFile(input: DocFileInput): Promise<DocFile | null>;
  findFile(
    ownerId: string,
    docId: string,
    mediaKey: string,
  ): Promise<DocFile | null>;
  findAllFiles(ownerId: string, docId: string): Promise<DocFile[] | null>;
  getBytesUsed(ownerId: string): Promise<number>;
  dettachFile({
    ownerId,
    docId,
    fileKey,
  }: {
    ownerId: string;
    docId: string;
    fileKey: string;
  }): Promise<DocFile | null>;

  findAllSnaps(
    authorId: string,
    docId: string,
    limit?: number,
    offset?: number,
  ): Promise<DocSnapPreview[] | null>;

  findSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<DocSnap | null>;
  createSnap({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
    docId
  }: DocSnapInput): Promise<DocSnap>;
  restoreSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<Doc | null>;

  addTags(
    input: { docId: string; tagId: string }[],
  ): Promise<{ docId: string; tagId: string }[] | null>;
  removeAllTags(docId: string): Promise<void>;
  removeTags(
    input: string[],
    docId: string,
  ): Promise<{ docId: string; tagId: string }[] | null>;
  create({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
  }: DocInput): Promise<Doc | null>;
  update({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
    id,
  }: DocUpdateInput): Promise<Doc | null>;
  destroy(id: string, authorId: string): Promise<Doc | null>;

  setSnapPreviews?(
    authorId: string,
    docId: string,
    snap: DocSnapPreview,
  ): Promise<void>;
  setDocPreviews?(authorId: string, doc: DocPreview): Promise<void>;
  delDocCompleteCache?(authorId: string, docId: string): Promise<void>;
  destroyDocCache?(authorId: string, docId: string): Promise<void>;
}

export class DocsRepository implements DocsRepo {
  constructor(private db: DBOrTx = defaultDb) {}

  async findAllPreviews(authorId: string): Promise<DocPreview[]> {
    const docs = await this.db.query.docsTable.findMany({
      where: {
        authorId,
      },
      columns: { content: false },
      orderBy: {
        id: "desc"
      }
    });
    return docs;
  }

  async findComplete(
    authorId: string,
    id: string,
  ): Promise<DocWithTags | null> {
    const doc = await this.db.query.docsTable.findFirst({
      where: { authorId, id },
      with: {
        docsToTags: {
          orderBy: { createdAt: "asc" },
          columns: {},
          with: {
            tag: { columns: { createdAt: false, updatedAt: false } },
          },
        },
      },
    });
    if (!doc) return null;
    const { docsToTags, ...rest } = doc;
    return {
      ...rest,
      tags: docsToTags.map((dt) => dt.tag).filter((tag) => tag !== null),
    };
  }

  async findPreview(authorId: string, id: string): Promise<DocPreview | null> {
    const { content, ...docPreview } = getColumns(docsTable);
    const [doc] = await this.db
      .select(docPreview)
      .from(docsTable)
      .where(and(eq(docsTable.authorId, authorId), eq(docsTable.id, id)));
    return doc ?? null;
  }

  async find(authorId: string, id: string): Promise<Doc | null> {
    const [doc] = await this.db
      .select()
      .from(docsTable)
      .where(and(eq(docsTable.authorId, authorId), eq(docsTable.id, id)));
    return doc ?? null;
  }

  async existsById(authorId: string, id: string): Promise<boolean> {
    const result = await this.db
      .select({ id: docsTable.id })
      .from(docsTable)
      .where(and(eq(docsTable.id, id), eq(docsTable.authorId, authorId)));
    return result.length > 0;
  }

  async findFile(ownerId: string, docId: string, mediaKey: string) {
    const [file] = await this.db
      .select()
      .from(docFilesTable)
      .where(
        and(
          eq(docFilesTable.ownerId, ownerId),
          eq(docFilesTable.docId, docId),
          eq(docFilesTable.mediaKey, mediaKey),
        ),
      );

    return file ?? null;
  }
  async findAllFiles(
    ownerId: string,
    docId: string,
  ): Promise<DocFile[] | null> {
    const files = await this.db.query.docFilesTable.findMany({
      where: {
        docId,
        ownerId,
      },
    });
    return files;
  }

  async getBytesUsed(ownerId: string): Promise<number> {
    const [totalBytes] = await this.db
      .select({ value: sum(docFilesTable.size) })
      .from(docFilesTable)
      .where(eq(docFilesTable.ownerId, ownerId));
    return Number(totalBytes.value);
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
    ownerId,
    docId,
    fileKey,
  }: {
    ownerId: string;
    docId: string;
    fileKey: string;
  }): Promise<DocFile | null> {
    const [docFile] = await this.db
      .delete(docFilesTable)
      .where(
        and(
          eq(docFilesTable.mediaKey, fileKey),
          eq(docFilesTable.ownerId, ownerId),
          eq(docFilesTable.docId, docId),
        ),
      )
      .returning();
    return docFile ?? null;
  }
  async findSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<DocSnap | null> {
    const [snap] = await this.db
      .select()
      .from(docsSnapsTable)
      .where(
        and(
          eq(docsSnapsTable.id, snapId),
          eq(docsSnapsTable.docId, docId),
          eq(docsSnapsTable.authorId, authorId),
        ),
      );
    return snap ?? null;
  }

  async findAllSnaps(
    authorId: string,
    docId: string,
    limit?: number,
    offset?: number,
  ): Promise<DocSnapPreview[] | null> {
    const snaps = await this.db.query.docsSnapsTable.findMany({
      where: {
        docId,
        authorId,
      },
      columns: {
        content: false,
      },
      orderBy: {
        id: "desc"
      },
      offset,
      limit,
    });
    return snaps ?? null;
  }

  async createSnap({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
    docId
  }: DocSnapInput): Promise<DocSnap> {
    const [newSnap] = await this.db
      .insert(docsSnapsTable)
      .values({
        metadata,
        metadata_nonce,
        content,
        content_nonce,
        key,
        key_nonce,
        authorId,
        docId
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
      const [snap] = await tx
        .select()
        .from(docsSnapsTable)
        .where(
          and(
            eq(docsSnapsTable.id, snapId),
            eq(docsSnapsTable.docId, docId),
            eq(docsSnapsTable.authorId, authorId),
          ),
        );
      if (snap) {
        const [restored] = await tx
          .update(docsTable)
          .set({
            metadata: snap.metadata,
            metadata_nonce: snap.metadata_nonce,
            content: snap.content,
            content_nonce: snap.content_nonce,
            key: snap.key,
            key_nonce: snap.key_nonce
          })
          .where(and(eq(docsTable.id, docId), eq(docsTable.authorId, authorId)))
          .returning();
        return restored;
      } else return null;
    });
    return transaction;
  }

  async addTags(
    input: { docId: string; tagId: string }[],
  ): Promise<{ docId: string; tagId: string }[] | null> {
    const docToTags = await this.db
      .insert(docsToTagsTable)
      .values(input)
      .returning();
    return docToTags;
  }

  async removeTags(
    tagIds: string[],
    docId: string,
  ): Promise<{ docId: string; tagId: string }[] | null> {
    const docToTags = await this.db
      .delete(docsToTagsTable)
      .where(
        and(
          inArray(docsToTagsTable.tagId, tagIds),
          eq(docsToTagsTable.docId, docId),
        ),
      )
      .returning();
    return docToTags;
  }

  async removeAllTags(docId: string): Promise<void> {
    await this.db
      .delete(docsToTagsTable)
      .where(eq(docsToTagsTable.docId, docId));
    return;
  }

  async create({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
  }: DocInput): Promise<Doc | null> {
    const [newDoc] = await this.db
      .insert(docsTable)
      .values({
        metadata,
        metadata_nonce,
        content,
        content_nonce,
        key,
        key_nonce,
        authorId,
      })
      .returning();
    return newDoc;
  }

  async update({
    metadata,
    metadata_nonce,
    content,
    content_nonce,
    key,
    key_nonce,
    authorId,
    id,
  }: DocUpdateInput): Promise<Doc | null> {
    const [updatedDoc] = await this.db
      .update(docsTable)
      .set({ metadata, metadata_nonce, content, content_nonce, key, key_nonce })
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
