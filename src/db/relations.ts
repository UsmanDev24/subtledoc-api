import { defineRelations } from "drizzle-orm";
import * as schema from "./schema/index";

export const relations = defineRelations(schema, (r) => ({
  docsToTagsTable: {
    doc: r.one.docsTable({
      from: r.docsToTagsTable.docId,
      to: r.docsTable.id
    }),
    tag: r.one.tagsTable({
      from : r.docsToTagsTable.tagId,
      to: r.tagsTable.id
    })
  },
  tagsTable: {
    author: r.one.usersTable({
      from: r.tagsTable.authorId,
      to: r.usersTable.id,
    }),
    docs: r.many.docsTable(),
    docsToTags: r.many.docsToTagsTable(),
  },
  filesTable: {
    owner: r.one.usersTable({
      from: r.filesTable.ownerId,
      to: r.usersTable.id,
    }),
    docs: r.many.docsTable({
      from: r.filesTable.id.through(r.filesToDocsTable.fileId),
      to: r.docsTable.id.through(r.filesToDocsTable.docId)
    }),
  },
  docsTable: {
    author: r.one.usersTable({
      from: r.docsTable.authorId,
      to: r.usersTable.id,
    }),
    tags: r.many.tagsTable({
      from: r.docsTable.id.through(r.docsToTagsTable.docId),
      to: r.tagsTable.id.through(r.docsToTagsTable.tagId),
    }),
    files: r.many.filesTable({
      from: r.docsTable.id.through(r.filesToDocsTable.docId),
      to: r.filesTable.id.through(r.filesToDocsTable.fileId),
    }),
    snaps: r.many.docsSnapsTable(),
    docsToTags: r.many.docsToTagsTable(),
  },

  docsSnapsTable: {
    parentdoc: r.one.docsTable({
      from: r.docsSnapsTable.docId,
      to: r.docsTable.id,
    }),
  },


  accountsTable: {
    users: r.one.usersTable({
      from: r.accountsTable.userId,
      to: r.usersTable.id
    })
  },
  sessionsTable: {
    users: r.one.usersTable({
      from: r.sessionsTable.userId,
      to: r.usersTable.id
    })
  },
  twoFactorsTable: {
    users: r.one.usersTable({
      from: r.twoFactorsTable.userId,
      to: r.usersTable.id
    })
  },
  usersTable: {
    docs: r.many.docsTable(),
    tags: r.many.tagsTable(),
    files: r.many.filesTable(),
    
    sessions: r.many.sessionsTable(),
    accounts: r.many.accountsTable(),
    twoFactors: r.many.twoFactorsTable(),

    storage: r.one.usersStorageTable({
      from: r.usersTable.id,
      to: r.usersStorageTable.userId
    }),
  },
}));
