import {
  createSelectSchema,
  createInsertSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";
import { userKeysTable,  } from "../../db/schema";

export const keysInsertSchema = createInsertSchema(userKeysTable, {
  userId: v.string()
})
export const keysUpdateSchema = createUpdateSchema(userKeysTable, {
  userId: v.string()
})
export const keysSelectSchema = createSelectSchema(userKeysTable)

export type KeysInput = v.InferInput<typeof keysInsertSchema>
export type Keys = v.InferOutput<typeof keysSelectSchema>
export type KeysUpdateInput = v.InferInput<typeof keysUpdateSchema>

export type UserPubKeys = {
  userId: string;
  boxPub: string;
  signPub: string;
}
export const preloginSchema = v.object({
  email: v.pipe(v.string(), v.rfcEmail()),
});

export type KdfSalt = {
        kdfSalt: string | null;
        kdfVersion: number | null;
        email: string
      }