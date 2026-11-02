import { eq, getColumns, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { usersStorageTable, usersTable } from "../../db/schema";
import {
  User,
  Storage,
} from "./users.schema";

export interface UsersRepo {
  find(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAvatar(id: string): Promise<{
    avatarKey: string | null;
    avatarUrl: string | null;
    avatarSize: number | null;
    name: string | null;
    image: string | null;
    id: string;
    username: string | null;
  } | null>;
  getUsedStorage(id: string): Promise<Storage>;
  updateUsedStorage(id: string, value: number): Promise<Storage>;
}

export class UsersRepository implements UsersRepo {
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
  async findAvatar(id: string): Promise<{
    avatarKey: string | null;
    avatarUrl: string | null;
    avatarSize: number | null;
    name: string | null;
    image: string | null;
    id: string;
    username: string | null;
  } | null> {
    const user = await this.db.query.usersTable.findFirst({
      where: { id },
      columns: {
        id: true,
        avatarKey: true,
        avatarUrl: true,
        avatarSize: true,
        image: true,
        username: true,
        name: true,
      },
    });
    return user ?? null;
  }

  async updateAvatar(input: {
    id: string;
    avatarKey: string;
    avatarSize: number;
    avatarUrl: string;
  }) {
    const { id, username, name, avatarKey, avatarSize, avatarUrl, image } =
      getColumns(usersTable);
    const [user] = await this.db
      .update(usersTable)
      .set({
        avatarKey: input.avatarKey,
        avatarSize: input.avatarSize,
        avatarUrl: input.avatarUrl,
      })
      .where(eq(usersTable.id, input.id))
      .returning({
        id,
        username,
        name,
        avatarKey,
        avatarSize,
        avatarUrl,
        image,
      });
    return user;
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
