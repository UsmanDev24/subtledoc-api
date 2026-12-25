import { eq, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { globalUsageTable, userUsageTable } from "../../db/schema";

const GLOBAL_USAGE_ID = 1;

export type GlobalUsageRecord = typeof globalUsageTable.$inferSelect;
export type UserUsageRecord = typeof userUsageTable.$inferSelect;

export interface UsageRepo {
  getGlobalBucketUsage(): Promise<GlobalUsageRecord>;
  updateGlobalBucketUsage(deltaBytes: number): Promise<GlobalUsageRecord>;
  getUserBucketUsage(userId: string): Promise<UserUsageRecord>;
  updateUserBucketUsage(
    userId: string,
    deltaBytes: number,
  ): Promise<UserUsageRecord>;
}

export class UsageRepository implements UsageRepo {
  constructor(private readonly db: DBOrTx = defaultDb) {}

  async getGlobalBucketUsage(): Promise<GlobalUsageRecord> {
    const existing = await this.findGlobalBucketUsage();
    if (existing) return existing;

    const [created] = await this.db
      .insert(globalUsageTable)
      .values({ id: GLOBAL_USAGE_ID })
      .onConflictDoNothing({ target: globalUsageTable.id })
      .returning();

    return created ?? (await this.findGlobalBucketUsage())!;
  }

  async updateGlobalBucketUsage(
    deltaBytes: number,
  ): Promise<GlobalUsageRecord> {
    const [updated] = await this.db
      .insert(globalUsageTable)
      .values({
        id: GLOBAL_USAGE_ID,
        bucketBytesUsed: deltaBytes,
      })
      .onConflictDoUpdate({
        target: globalUsageTable.id,
        set: {
          bucketBytesUsed: sql`${globalUsageTable.bucketBytesUsed} + ${deltaBytes}`,
        },
      })
      .returning();

    return updated;
  }

  async getUserBucketUsage(userId: string): Promise<UserUsageRecord> {
    const existing = await this.findUserBucketUsage(userId);
    if (existing) return existing;

    const [created] = await this.db
      .insert(userUsageTable)
      .values({ userId })
      .onConflictDoNothing({ target: userUsageTable.userId })
      .returning();

    return created ?? (await this.findUserBucketUsage(userId))!;
  }

  async updateUserBucketUsage(
    userId: string,
    deltaBytes: number,
  ): Promise<UserUsageRecord> {
    const [updated] = await this.db
      .insert(userUsageTable)
      .values({
        userId,
        bucketBytesUsed: deltaBytes,
      })
      .onConflictDoUpdate({
        target: userUsageTable.userId,
        set: {
          bucketBytesUsed: sql`${userUsageTable.bucketBytesUsed} + ${deltaBytes}`,
        },
      })
      .returning();

    return updated;
  }

  private async findGlobalBucketUsage(): Promise<
    GlobalUsageRecord | undefined
  > {
    const [row] = await this.db
      .select()
      .from(globalUsageTable)
      .where(eq(globalUsageTable.id, GLOBAL_USAGE_ID));

    return row;
  }

  private async findUserBucketUsage(
    userId: string,
  ): Promise<UserUsageRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(userUsageTable)
      .where(eq(userUsageTable.userId, userId));

    return row;
  }
}
