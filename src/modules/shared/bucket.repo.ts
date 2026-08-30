import { eq, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { globalUsageTable } from "../../db/schema";

export interface BucketUsageRepo {
  getTotalUsage(): Promise<Storage>;
  updateUsage(value: number): Promise<Storage>
}

export type Storage = {
    id: string;
    bytes_used: number | null;
}

export class BucketUsageRepository {
  constructor(private db: DBOrTx = defaultDb) {}

  async getTotalUsage(): Promise<Storage> {
    let [storage] = await this.db
      .select()
      .from(globalUsageTable)
      .where(eq(globalUsageTable.id, "Bucket_usage"));
    if (!storage)
      [storage] = await this.db
        .insert(globalUsageTable)
        .values({ id: "Bucket_usage" })
        .returning();
    return storage;
  }

  async updateUsage(value: number): Promise<Storage> {
    let [storage] = await this.db
      .update(globalUsageTable)
      .set({
        bytes_used: sql`${globalUsageTable.bytes_used} + ${value}`,
      })
      .where(eq(globalUsageTable.id, "Bucket_usage"))
      .returning();

    if (!storage)
      [storage] = await this.db
        .insert(globalUsageTable)
        .values({ id: "Bucket_usage", bytes_used: value })
        .returning();
    return storage;
  }
}
