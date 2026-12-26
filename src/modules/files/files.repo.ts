import { and, eq, getColumns, inArray, sum } from "drizzle-orm";
import { type DBOrTx, db as defaultDb } from "../../db/drizzle";

import {
  FileWithDocs,
  LinkDoc,
  type EncFile,
  type EncFileDbInput,
} from "./files.schema";
import { filesToDocsTable, filesTable } from "../../db/schema";

export interface FilesRepo {
  existsById(ownerId: string, fileId: string): Promise<Boolean>;
  find(ownerId: string, fileId: string): Promise<EncFile | null>;
  findALL(ownerId: string): Promise<EncFile[]>;
  create(input: EncFileDbInput): Promise<EncFile>;
  getUsedBytes(ownerId: string): Promise<number>;
  linkDoc(fileId: string, docId: string): Promise<LinkDoc>;
  unLinkDoc(fileId: string, docId: string): Promise<LinkDoc>;
  findWithLinkedDocs(
    ownerId: string,
    fileId: string,
  ): Promise<FileWithDocs | null>;
  remove(ownerId: string, fileId: string): Promise<EncFile>;
  removeAll(ownerId: string): Promise<EncFile[]>;
}

export class FilesRepository implements FilesRepo {
  constructor(private db: DBOrTx = defaultDb) {}

  async existsById(ownerId: string, fileId: string): Promise<Boolean> {
    const data = await this.db.query.filesTable.findFirst({
      where: { ownerId, id: fileId },
      columns: { id: true },
    });
    return !!data;
  }
  async findALL(ownerId: string): Promise<EncFile[]> {
    const data = await this.db.query.filesTable.findMany({
      where: { ownerId },
    });
    return data;
  }

  async getUsedBytes(ownerId: string): Promise<number> {
    const [totalBytes] = await this.db
      .select({ value: sum(filesTable.size) })
      .from(filesTable)
      .where(eq(filesTable.ownerId, ownerId));
    return Number(totalBytes.value);
  }

  async find(ownerId: string, fileId: string): Promise<EncFile | null> {
    const [data] = await this.db
      .select()
      .from(filesTable)
      .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, ownerId)));
    return data ?? null;
  }

  async linkDoc(fileId: string, docId: string): Promise<LinkDoc> {
    const [data] = await this.db
      .insert(filesToDocsTable)
      .values({ fileId, docId })
      .returning();
    return data;
  }

  async unLinkDoc(fileId: string, docId: string): Promise<LinkDoc> {
    const [data] = await this.db
      .delete(filesToDocsTable)
      .where(
        and(
          eq(filesToDocsTable.fileId, fileId),
          eq(filesToDocsTable.docId, docId),
        ),
      )
      .returning();
    return data ?? null;
  }

  async findWithLinkedDocs(
    ownerId: string,
    fileId: string,
  ): Promise<FileWithDocs | null> {
    const data = await this.db.query.filesTable.findFirst({
      where: {
        id: fileId,
        ownerId,
      },
      with: {
        docs: {
          columns: {
            id: true,
          },
        },
      },
    });
    return data ?? null;
  }

  async create(input: EncFileDbInput): Promise<EncFile> {
    const [data] = await this.db.insert(filesTable).values(input).returning();
    return data;
  }

  async remove(ownerId: string, fileId: string): Promise<EncFile> {
    const [data] = await this.db
      .delete(filesTable)
      .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, ownerId)))
      .returning();
    return data;
  }

  async removeAll(ownerId: string): Promise<EncFile[]> {
    const data = await this.db
      .delete(filesTable)
      .where( eq(filesTable.ownerId, ownerId))
      .returning();
    return data;
  }
}
