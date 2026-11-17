import {
  createSelectSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";
import { usersTable, usersStorageTable, } from "../../db/schema";

const userSelectSchema = createSelectSchema(usersTable);
const userStorageSelect = createSelectSchema(usersStorageTable);

export type User = v.InferOutput<typeof userSelectSchema>;
export type Storage = v.InferOutput<typeof userStorageSelect>;

export const setPasswordSchema = v.object({
  newPassword : v.string(),
})
export const verifyPasswordSchema = v.object({
  password: v.string()
})

export const userAvatarUpdateSchema = v.object({
  avatar: v.pipe(
    v.file(),
    v.mimeType([
      "image/png",
      "image/jpg",
      "image/jpeg",
      "image/webp",
      "image/gif",
    ]),
    v.maxSize(3 * 1024 * 1024, "Image must be under 3 MB."),
  ),
});
