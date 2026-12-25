import { eq, getColumns, type SQL } from "drizzle-orm";
import { db as defaultDb, type DBOrTx } from "../../db/drizzle";
import {  usersTable } from "../../db/schema";
import { User } from "./users.schema";

export type UserAvatar = Pick<
  User,
  "id" | "username" | "name" | "avatarId" | "avatarSize" | "image"
>;

export interface UsersRepo {
  find(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAvatar(id: string): Promise<UserAvatar | null>;
  updateAvatar(input: {
    id: string;
    avatarId: string;
    avatarSize: number;
  }): Promise<UserAvatar | undefined>;
}

export class UsersRepository implements UsersRepo {
  constructor(private db: DBOrTx = defaultDb) {}

  private async findOneBy(condition: SQL): Promise<User | null> {
    const [user] = await this.db.select().from(usersTable).where(condition);
    return user ?? null;
  }

  private getAvatarColumns() {
    const { id, username, name, avatarId, avatarSize, image } =
      getColumns(usersTable);
    return { id, username, name, avatarId, avatarSize, image };
  }

  async find(id: string): Promise<User | null> {
    return this.findOneBy(eq(usersTable.id, id));
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.findOneBy(eq(usersTable.username, username));
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.findOneBy(eq(usersTable.email, email));
  }

  async findAvatar(id: string): Promise<UserAvatar | null> {
    const [user] = await this.db
      .select(this.getAvatarColumns())
      .from(usersTable)
      .where(eq(usersTable.id, id));
    return user ?? null;
  }

  async updateAvatar(input: {
    id: string;
    avatarId: string;
    avatarSize: number;
  }): Promise<UserAvatar | undefined> {
    const [user] = await this.db
      .update(usersTable)
      .set({
        avatarId: input.avatarId,
        avatarSize: input.avatarSize,
      })
      .where(eq(usersTable.id, input.id))
      .returning(this.getAvatarColumns());
    return user;
  }
}
