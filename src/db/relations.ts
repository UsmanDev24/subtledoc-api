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
  docFilesTable: {
    owner: r.one.usersTable({
      from: r.docFilesTable.ownerId,
      to: r.usersTable.id
    }),
    doc: r.one.docsTable({
      from: r.docFilesTable.docId,
      to: r.docsTable.id
    })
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
    snaps: r.many.docsSnapsTable(),
    files: r.many.docFilesTable(),
    docsToTags: r.many.docsToTagsTable(),
  },

  docsSnapsTable: {
    parentdoc: r.one.docsTable({
      from: r.docsSnapsTable.docId,
      to: r.docsTable.id,
    }),
  },

  usersStorageTable: {

  },

  userlastReadTable: {

  },

  userUrgentNotifyTable: {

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
    files: r.many.docFilesTable(),
    
    sessions: r.many.sessionsTable(),
    accounts: r.many.accountsTable(),
    twoFactors: r.many.twoFactorsTable(),

    storage: r.one.usersStorageTable({
      from: r.usersTable.id,
      to: r.usersStorageTable.userId
    }),
    urgentNotifications: r.one.userUrgentNotifyTable({
      from: r.usersTable.id,
      to: r.userUrgentNotifyTable.userId
    }),
    lastReads: r.one.userlastReadTable({
      from: r.usersTable.id,
      to: r.userlastReadTable.userId
    }),
    ownedGroups: r.many.groupsTable({
      alias: "owner",
    }),
    joinedGroupes: r.many.usersToGroupsTable(),
  },

  groupsTable: {
    owner: r.one.usersTable({
      from: r.groupsTable.ownerId,
      to: r.usersTable.id,
      alias: "owner",
    }),
    members: r.many.usersToGroupsTable({
      where: { approved: true },
    }),
    waitingMembers: r.many.usersToGroupsTable({
      where: { approved: false },
    }),
    groupDocs: r.many.groupDocsTable(),
    

  },

  usersToGroupsTable: {
    group: r.one.groupsTable({
      from: r.usersToGroupsTable.groupId,
      to: r.groupsTable.id,
    }),
    memberDetail: r.one.usersTable({
      from: r.usersToGroupsTable.memberId,
      to: r.usersTable.id,
    }),
  },

  groupAdminsThreadsTable: {
    
  },

  groupFilesTable: {

  },

  groupDocsThreadsTable: {

  },
  groupDocFilesTable : {

  },

  groupDocsTable: {
    content: r.many.groupDocPartsTable(),
    group: r.one.groupsTable({
      from: r.groupDocsTable.groupId,
      to: r.groupsTable.id,
    }),
    admin: r.one.usersToGroupsTable({
      from: r.groupDocsTable.adminId,
      to: r.usersToGroupsTable.memberId,
      where: {
        admin: true,
      },
    }),
  },

  groupDocPartCommentsTable: {

  },

  groupDocPartsTable: {
    groupDoc: r.one.groupDocsTable({
      from: r.groupDocPartsTable.groupDocId,
      to: r.groupDocsTable.id,
    }),
    author: r.one.usersToGroupsTable({
      from: r.groupDocPartsTable.authorId,
      to: r.usersToGroupsTable.memberId,
      alias: "groupDoc_author",
    }),
    editor: r.one.usersToGroupsTable({
      from: r.groupDocPartsTable.editedBy,
      to: r.usersToGroupsTable.memberId,
      alias: "groupDoc_editor",
    }),
    snaps: r.many.groupDocPartSnapsTable(),
  },

  groupDocPartSnapsTable: {
    parentdoc: r.one.groupDocPartsTable({
      from: r.groupDocPartSnapsTable.parentId,
      to: r.groupDocPartsTable.id,
    }),
    editor: r.one.usersToGroupsTable({
      from: r.groupDocPartSnapsTable.editedBy,
      to: r.usersToGroupsTable.memberId,
    }),
  },
}));
