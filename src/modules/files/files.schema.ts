import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";
import { filesTable } from "../../db/schema";

const fileSelectSchema = createSelectSchema(filesTable, {
  metadata: v.string(),
});

export const fileFormSchema = v.object({
  encryptedBlob : v.file(),
  metadata: v.string(),
  metadata_nonce: v.string(),
  object_nonce: v.string(),
  key: v.string(),
})

export type FileFormInput = v.InferInput<typeof fileFormSchema> 
export type EncFile = v.InferOutput<typeof fileSelectSchema>;
export const linkFileParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
  fileId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});
export const getFileParamSchema = v.object({
  fileId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});
export type EncFileDbInput = {
  id?: string | undefined;
  size: number;
  metadata: string;
  metadata_nonce: string;
  object_nonce: string,
  key: string;
  ownerId: string;
  objectId: string;
  createdAt?: Date | undefined;
};
export type LinkDoc = {
  createdAt: Date;
  docId: string;
  fileId: string;
};
export type FileWithDocs = {
  objectId: string;
  createdAt: Date;
  docs: {
    id: string;
  }[];
  id: string;
  key: string;
  metadata: string;
  metadata_nonce: string;
  object_nonce: string,
  ownerId: string;
  size: number;
};
