import {
  createSelectSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";
import { usersTable, usersStorageTable } from "../../db/schema";

const userSelectSchema = createSelectSchema(usersTable)
const userStorageSelect = createSelectSchema(usersStorageTable)

export type User = v.InferOutput <typeof userSelectSchema>
export type Storage = v.InferOutput <typeof userStorageSelect>
