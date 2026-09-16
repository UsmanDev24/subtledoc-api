import {
  createSelectSchema,
  createInsertSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";
import { usersTable, usersStorageTable, userKeysTable } from "../../db/schema";

const userSelectSchema = createSelectSchema(usersTable);
const userStorageSelect = createSelectSchema(usersStorageTable);
export const userKeysInsertSchema = createInsertSchema(userKeysTable, {
  userId: v.string(),
});
export const userKeysUpdateSchema = createUpdateSchema(userKeysTable, {
  userId: v.string(),
});

export const preloginSchema = v.object({
  email: v.pipe(v.string(), v.rfcEmail())
})
export type UserKeysInput = v.InferInput<typeof userKeysInsertSchema>;
export type UserKeysUpdate = v.InferInput<typeof userKeysUpdateSchema>;
export type User = v.InferOutput<typeof userSelectSchema>;
export type Storage = v.InferOutput<typeof userStorageSelect>;
export type UserKeys = {
  boxPrivNonce: string;
  boxPub: string;
  createdAt: Date;
  encryptedBoxPriv: string;
  kdfSalt: string;
  signPub: string | null;
  updatedAt: Date;
  userId: string;
};
export type BoxPub = {
  boxPub: string;
  userId: string;
};

