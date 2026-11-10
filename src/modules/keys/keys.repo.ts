import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import { userKeysTable } from "../../db/schema";
import { eq, getColumns, sql, inArray } from "drizzle-orm";
import {
  type kdfVersion,
  UserPubKeys,
  type Keys,
  type KeysInput,
  type KeysUpdateInput,
} from "./keys.schema";
export class UsersKeysRepository {
  constructor(private db: DBOrTx = defaultDb) {}

  async createUserKeys(input: KeysInput): Promise<Keys> {
    const [userKeys] = await this.db
      .insert(userKeysTable)
      .values(input)
      .returning();
    return userKeys;
  }

  async getUserKeys(id: string): Promise<Keys | null> {
    const userKeys = await this.db.query.userKeysTable.findFirst({
      where: { userId: id },
    });
    return userKeys ?? null;
  }

  async findKdfSalt(email: string): Promise< kdfVersion | null> {
    const kdfVersion = await this.db.query.usersTable.findFirst({
      where: { email },
      columns: { kdfVersion: true, email: true },
    });
    return kdfVersion ?? null;
  }
  async getPublicKey(userId: string): Promise<UserPubKeys | null> {
    const userKeys = await this.db.query.userKeysTable.findFirst({
      where: { userId: userId },
      columns: { boxPub: true, userId: true, signPub: true },
    });
    return userKeys ?? null;
  }

  async getManyPublicKeys(ids: string[]): Promise<UserPubKeys[]> {
    const { boxPub, userId, signPub } = getColumns(userKeysTable);
    const usersKeys = await this.db
      .select({ userId, boxPub, signPub })
      .from(userKeysTable)
      .where(inArray(userKeysTable.userId, ids));
    return usersKeys;
  }

  async updateUserKeys(input: KeysUpdateInput): Promise<Keys> {
    const [userKeys] = await this.db
      .update(userKeysTable)
      .set(input)
      .where(eq(userKeysTable.userId, input.userId))
      .returning();
    return userKeys;
  }
}
