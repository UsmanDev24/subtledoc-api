import { docFilesTable, docsSnapsTable, docsTable } from "../../db/schema";
import {
  createSelectSchema,
  createInsertSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import { parse, InferOutput, InferInput, string, omit, optional } from "valibot";
import { type DBOrTx } from "../../db/drizzle"
 
export const docSelectSchema = createSelectSchema(docsTable);
export const docInsertSchema =createInsertSchema(docsTable, {
    
}) 
export const docUpdateSchema = createUpdateSchema(docsTable);
export const DocfileSelectSchema = createSelectSchema(docFilesTable)
export const DocfileInsertSchema = createInsertSchema(docFilesTable)
export const DocSnapSelectSchema = createSelectSchema(docsSnapsTable)
export const DocSnapInsertSchema = createInsertSchema(docsSnapsTable)

export type Doc = InferOutput<typeof docSelectSchema>;
export type DocFile = InferOutput<typeof DocfileSelectSchema>;
export type DocSnap = InferOutput<typeof DocSnapSelectSchema>

export type DocInput = {
    createdAt?: Date | undefined;
    updatedAt?: Date | undefined;
    id?: string | undefined;
    title?: string | null | undefined;
    content: string;
    remark?: string | null | undefined;
    authorId: string;
}

export type DocFileInput   = {
    id?: string | undefined;
    type: string;
    name?: string | null | undefined;
    size: number;
    remark?: string | null | undefined;
    docId: string;
    ownerId: string;
    mediaKey?: string | null | undefined;
    createdAt?: Date | null | undefined;
}


export type DocSnapInput = {
    authorId: string;
    id?: string | undefined;
    content: string;
    remark?: string | null | undefined;
    docId: string;
    createdAt?: Date | null | undefined;
}

export type DocUpdateInput = {
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
  id: string;
  title?: string | null | undefined;
  content: string;
  remark?: string | null | undefined;
  authorId: string;
};

export type DocWithTagsInput = {
    id: string ;
    authorId: string;
    content: string;
    remark?: string | null | undefined;
    tags?: {
        authorId: string;
        name: string;
    }[] | null | undefined;
    title?: string | null;
} 

export type DocWithTags = {
    authorId: string;
    content: string;
    createdAt: Date;
    id: string;
    remark: string | null;
    tags: {
        authorId: string;
        id: string;
        name: string;
    }[];
    title: string | null;
    updatedAt: Date;
} | undefined