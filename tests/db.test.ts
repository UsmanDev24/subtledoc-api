import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { db } from "../src/db/drizzle";
import * as schema from "../src/db/schema";
import {getColumns } from "drizzle-orm";


const { ...allUser } = getColumns(schema.usersTable);

beforeAll(async () => {
  await db.delete(schema.usersTable);
});
let user: typeof schema.usersTable.$inferSelect,
  private_doc: typeof schema.docsTable.$inferSelect,
  tag1: typeof schema.tagsTable.$inferSelect,
  tag2: typeof schema.tagsTable.$inferSelect,
  doctoTag;

test("should create user ", async () => {
  [user] = await db
    .insert(schema.usersTable)
    .values({ username: "test", firstName: "test", email: "mail@" })
    .returning({ ...allUser });

  expect(user).toBeObject();
});

test("Should create two tag", async () => {
  const { ...tagcol } = getColumns(schema.tagsTable);
  [tag1] = await db
    .insert(schema.tagsTable)
    .values({ authorId: user.id, name: "good-docs" })
    .returning({ ...tagcol });
  [tag2] = await db
    .insert(schema.tagsTable)
    .values({ authorId: user.id, name: "besty" })
    .returning({ ...tagcol });

  expect(tag1).toBeObject();
  expect(tag2).toBeObject();
});

test("should create private doc and find full user", async () => {
  const { ...docCol } = getColumns(schema.docsTable);
  [private_doc] = await db
    .insert(schema.docsTable)
    .values({ authorId: user.id, title: "nice", content: "to see" })
    .returning({ ...docCol });

  let [doc2] = await db
    .insert(schema.docsTable)
    .values({
      authorId: user.id,
      title: "nice again",
      content: "to see 2nd time",
    })
    .returning({ ...docCol });
  await db.transaction(async (tx) => {
    await tx
    .insert(schema.docsToTagsTable)
    .values({ docId: private_doc.id, tagId: tag1.id })
    .returning();

   const d = await tx
    .insert(schema.docsToTagsTable)
    .values({ docId: private_doc.id, tagId: tag1.id })
    .onConflictDoNothing()
    .returning();
    console.log(d)
  await tx
    .insert(schema.docsToTagsTable)
    .values({ docId: doc2.id, tagId: tag2.id })
    .returning();
  })
  

  const fuser = await db.query.usersTable.findFirst({
    where: { id: user.id },
    with: { docs: { with: { tags: true } } },
  });
  //console.dir(fuser, { depth: null, colors: true });

  expect(private_doc).toBeObject();
  expect(doc2).toBeObject();
});

let group1: typeof schema.groupsTable.$inferSelect,
  user2: typeof schema.usersTable.$inferSelect;

test("should create group and become admin", async () => {
  [group1] = await db.insert(schema.groupsTable).values({name: "myGroup1", ownerId: user.id})
    .returning()
  await db.insert(schema.usersToGroupsTable).values({admin: true, approved: true,
    memberId: user.id, groupId: group1.id
  })


  expect(group1).toBeObject()
});

test("create testuser2 and join group", async() => {
  [user2] = await db
    .insert(schema.usersTable)
    .values({ username: "me2", firstName: "you chose", email: "idk" })
    .returning();

  await db.insert(schema.usersToGroupsTable).values({
    memberId: user2.id,
    groupId: group1.id
  }).returning()


  expect(user2).toBeObject();
})

test("Get pending approved members and approve theme", async() => {
  const fgroup = await db.query.usersToGroupsTable.findMany({
    where: {groupId: group1.id, approved: false},
  })
  console.dir(fgroup, {depth: null})
  expect(fgroup).toBeObject()

})
afterAll(async () => {
  await db.delete(schema.usersTable);
});
