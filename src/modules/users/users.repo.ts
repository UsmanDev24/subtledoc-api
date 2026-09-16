import { eq, getColumns, inArray, sql } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { userKeysTable, usersStorageTable, usersTable } from "../../db/schema";
import sodium from "libsodium-wrappers-sumo";
import {
  User,
  Storage,
  UserKeysInput,
  UserKeysUpdate,
  UserKeys,
  BoxPub,
} from "./users.schema";

export interface UsersRepo {
  find(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  getUsedStorage(id: string): Promise<Storage>;
  updateUsedStorage(id: string, value: number): Promise<Storage>;
  createUserKeys(input: UserKeysInput): Promise<UserKeys>;
  getUserKeys(id: string): Promise<UserKeys | null>;
  getPublicKey(id: string): Promise<BoxPub | null>;
  getManyPublicKeys(ids: string[]): Promise<BoxPub[]>;
  updateUserKeys(input: UserKeysUpdate): Promise<UserKeys>;
  findKdfSalt(email: string): Promise<{ kdfSalt: string } | null>;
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

  async createUserKeys(input: UserKeysInput): Promise<UserKeys> {
    const [userKeys] = await this.db
      .insert(userKeysTable)
      .values(input)
      .returning();
    return userKeys;
  }

  async getUserKeys(id: string): Promise<UserKeys | null> {
    const userKeys = await this.db.query.userKeysTable.findFirst({
      where: { userId: id },
    });
    return userKeys ?? null;
  }

  async findKdfSalt(email: string): Promise<{
    kdfSalt: string;
  } | null> {
    const salt = await this.db.query.usersTable.findFirst({
      where: { email },
      columns: { kdfSalt: true },
    });
    return salt ?? null;
  }
  async getPublicKey(id: string): Promise<BoxPub | null> {
    const userKeys = await this.db.query.userKeysTable.findFirst({
      where: { userId: id },
      columns: { boxPub: true, userId: true },
    });
    return userKeys ?? null;
  }

  async getManyPublicKeys(ids: string[]): Promise<BoxPub[]> {
    const { boxPub, userId } = getColumns(userKeysTable);
    const usersKeys = await this.db
      .select({ userId, boxPub })
      .from(userKeysTable)
      .where(inArray(userKeysTable.userId, ids));
    return usersKeys;
  }

  async updateUserKeys(input: UserKeysUpdate): Promise<UserKeys> {
    const [userKeys] = await this.db
      .update(userKeysTable)
      .set({
        kdfSalt: input.kdfSalt,
        encryptedBoxPriv: input.encryptedBoxPriv,
        boxPrivNonce: input.boxPrivNonce,
      })
      .returning();
    return userKeys;
  }
}
