import { eq, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { usersStorageTable, usersTable } from "../../db/schema";
import { User, Storage } from "./users.schema";

export interface UsersRepo {
  find(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  getUsedStorage(id: string): Promise<Storage >;
  updateUsedStorage(id: string, value: number): Promise<Storage >;
}

export class UsersRepository {
  constructor(private db: DBOrTx = defaultDb) {}

  async find(id: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id));
    return user ?? null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, username));
    return user ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email));
    return user ?? null;
  }

  async getUsedStorage(id: string): Promise<Storage> {
    let [storage] = await this.db
      .select()
      .from(usersStorageTable)
      .where(eq(usersStorageTable.userId, id));
    if (!storage)
      [storage] = await this.db
        .insert(usersStorageTable)
        .values({ userId: id })
        .returning();
    return storage;
  }

  async updateUsedStorage(id: string, value: number): Promise<Storage> {
    let [storage] = await this.db
      .update(usersStorageTable)
      .set({
        bytes_used: sql`${usersStorageTable.bytes_used} + ${value}`,
      })
      .where(eq(usersStorageTable.userId, id))
      .returning();
    if (!storage)
      [storage] = await this.db
        .insert(usersStorageTable)
        .values({ userId: id, bytes_used: value })
        .returning();
    return storage;
  }
}
