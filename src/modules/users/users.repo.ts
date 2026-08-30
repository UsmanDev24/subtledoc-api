import { eq, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { usersStorageTable, usersTable } from "../../db/schema";
import { User , Storage} from "./users.schema";

export interface UsersRepo {
  find(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  getUsedStorage(id: string): Promise<Storage | null>;
  updateUsedStorage(id: string, value: number): Promise<Storage | null>;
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

  async getUsedStorage(id: string): Promise<Storage | null> {
    const [storage] = await this.db
      .select()
      .from(usersStorageTable)
      .where(eq(usersStorageTable.userId, id));
    return storage??null
  }

  async updateUsedStorage(id: string, value: number): Promise<Storage | null> {
    const [storage] = await this.db
      .update(usersStorageTable)
      .set({
        bytes_used: sql`${usersStorageTable.bytes_used} + ${value}`,
      })
      .where(eq(usersStorageTable.userId, id))
      .returning();
    
    return storage
  }
}
