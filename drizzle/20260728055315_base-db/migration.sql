CREATE TABLE "activity_logs" (
	"id" serial PRIMARY KEY,
	"itemId" uuid NOT NULL,
	"actorId" uuid NOT NULL,
	"itemType" varchar NOT NULL,
	"message" varchar NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "docs_files" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"type" varchar NOT NULL,
	"name" varchar,
	"size" integer NOT NULL,
	"remark" varchar,
	"docId" uuid NOT NULL,
	"ownerId" uuid NOT NULL,
	"mediaKey" uuid UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "docs_snaps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"content" text NOT NULL,
	"remark" varchar,
	"docId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "docs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"title" varchar,
	"content" text NOT NULL,
	"remark" varchar,
	"authorId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "docs_to_tags" (
	"docId" uuid,
	"tagId" uuid,
	CONSTRAINT "docs_to_tags_id" PRIMARY KEY("docId","tagId")
);
--> statement-breakpoint
CREATE TABLE "global_usage" (
	"id" varchar PRIMARY KEY,
	"bytes_used" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "group_admins_threads" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"groupId" uuid NOT NULL,
	"authorId" uuid NOT NULL,
	"message" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "group_doc_files" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"type" varchar NOT NULL,
	"name" varchar,
	"size" integer NOT NULL,
	"remark" varchar,
	"groupDocId" uuid NOT NULL,
	"ownerId" uuid NOT NULL,
	"mediaKey" uuid UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "group_doc_part_comments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"docPartId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"message" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "group_doc_part_snaps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"parentId" uuid NOT NULL,
	"editedBy" uuid NOT NULL,
	"content" text,
	"remark" varchar,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "group_doc_parts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"groupDocId" uuid NOT NULL,
	"authorId" uuid NOT NULL,
	"editedBy" uuid NOT NULL,
	"content" text,
	"remark" varchar,
	"position" integer NOT NULL,
	"lock" boolean DEFAULT true,
	"adminLock" boolean DEFAULT false,
	"lastActivityAt" timestamp with time zone DEFAULT now(),
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "group_docs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"groupId" uuid NOT NULL,
	"adminId" uuid NOT NULL,
	"title" varchar NOT NULL,
	"remark" varchar,
	"lock" boolean DEFAULT false,
	"lastActivityAt" timestamp with time zone DEFAULT now(),
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "group_docs_threads" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"groupDocId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"message" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "group_files" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"type" varchar NOT NULL,
	"name" varchar,
	"size" integer NOT NULL,
	"remark" varchar,
	"groupId" uuid NOT NULL,
	"ownerId" uuid NOT NULL,
	"mediaKey" uuid UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"name" varchar NOT NULL,
	"ownerId" uuid NOT NULL,
	"joinId" uuid DEFAULT gen_random_uuid() UNIQUE,
	"approveFirst" boolean DEFAULT true,
	"maxMembers" integer DEFAULT 7,
	"lastActivityAt" timestamp with time zone DEFAULT now(),
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone,
	CONSTRAINT "groups_ownerId_name_unique" UNIQUE("ownerId","name")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"name" varchar NOT NULL,
	"authorId" uuid NOT NULL,
	CONSTRAINT "tags_authorId_name_unique" UNIQUE NULLS NOT DISTINCT("authorId","name")
);
--> statement-breakpoint
CREATE TABLE "user_urgent_notifications" (
	"userId" uuid PRIMARY KEY,
	"type" varchar,
	"message" varchar,
	"itemId" uuid
);
--> statement-breakpoint
CREATE TABLE "user_last_read" (
	"userId" uuid,
	"itemId" uuid,
	"itemType" varchar,
	"highPriority" boolean DEFAULT false,
	"lastReadAt" timestamp with time zone DEFAULT now(),
	CONSTRAINT "last_read_id" PRIMARY KEY("userId","itemId","itemType")
);
--> statement-breakpoint
CREATE TABLE "users_storage" (
	"userId" uuid PRIMARY KEY,
	"bytes_used" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"userName" varchar UNIQUE,
	"userNamekey" integer,
	"provider" varchar DEFAULT 'Local',
	"googleId" varchar UNIQUE,
	"verified" boolean DEFAULT false,
	"password" varchar,
	"firstName" varchar,
	"lastName" varchar,
	"avatarUrl" varchar,
	"deletedAt" timestamp with time zone,
	"verification_code" integer,
	"vcode_createdAt" timestamp with time zone,
	"unverified_email" varchar,
	"email" varchar UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users_to_groups" (
	"groupId" uuid,
	"memberId" uuid,
	"role" varchar DEFAULT 'r' NOT NULL,
	"approved" boolean DEFAULT false,
	"admin" boolean DEFAULT false,
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone,
	CONSTRAINT "users_to_groups_id" PRIMARY KEY("groupId","memberId")
);
--> statement-breakpoint
CREATE INDEX "activity_logs_itemId_itemType_createdAt_index" ON "activity_logs" ("itemId","itemType","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "docs_files_ownerId_docId_index" ON "docs_files" ("ownerId","docId");--> statement-breakpoint
CREATE INDEX "docs_snaps_docId_id_index" ON "docs_snaps" ("docId","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "docs_authorId_id_index" ON "docs" ("authorId","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "docs_to_tags_tagId_index" ON "docs_to_tags" ("tagId");--> statement-breakpoint
CREATE INDEX "group_admins_threads_groupId_createdAt_index" ON "group_admins_threads" ("groupId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_doc_files_groupDocId_ownerId_index" ON "group_doc_files" ("groupDocId","ownerId");--> statement-breakpoint
CREATE INDEX "group_doc_part_comments_docPartId_createdAt_index" ON "group_doc_part_comments" ("docPartId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_doc_part_snaps_parentId_id_index" ON "group_doc_part_snaps" ("parentId","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_doc_parts_groupDocId_authorId_index" ON "group_doc_parts" ("groupDocId","authorId");--> statement-breakpoint
CREATE INDEX "group_doc_parts_groupDocId_createdAt_index" ON "group_doc_parts" ("groupDocId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_docs_groupId_adminId_index" ON "group_docs" ("groupId","adminId");--> statement-breakpoint
CREATE INDEX "group_docs_groupId_createdAt_index" ON "group_docs" ("groupId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_docs_threads_groupDocId_createdAt_index" ON "group_docs_threads" ("groupDocId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "group_files_groupId_ownerId_index" ON "group_files" ("groupId","ownerId");--> statement-breakpoint
CREATE INDEX "user_last_read_userId_index" ON "user_last_read" ("userId") WHERE "highPriority" = true;--> statement-breakpoint
CREATE INDEX "users_to_groups_memberId_index" ON "users_to_groups" ("memberId");--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actorId_users_id_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_files" ADD CONSTRAINT "docs_files_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_files" ADD CONSTRAINT "docs_files_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD CONSTRAINT "docs_snaps_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD CONSTRAINT "docs_to_tags_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD CONSTRAINT "docs_to_tags_tagId_tags_id_fkey" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_admins_threads" ADD CONSTRAINT "group_admins_threads_groupId_groups_id_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_admins_threads" ADD CONSTRAINT "group_admins_threads_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_files" ADD CONSTRAINT "group_doc_files_groupDocId_group_docs_id_fkey" FOREIGN KEY ("groupDocId") REFERENCES "group_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_files" ADD CONSTRAINT "group_doc_files_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_part_comments" ADD CONSTRAINT "group_doc_part_comments_docPartId_group_doc_parts_id_fkey" FOREIGN KEY ("docPartId") REFERENCES "group_doc_parts"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_part_comments" ADD CONSTRAINT "group_doc_part_comments_memberId_users_id_fkey" FOREIGN KEY ("memberId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_part_snaps" ADD CONSTRAINT "group_doc_part_snaps_parentId_group_doc_parts_id_fkey" FOREIGN KEY ("parentId") REFERENCES "group_doc_parts"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_part_snaps" ADD CONSTRAINT "group_doc_part_snaps_editedBy_users_id_fkey" FOREIGN KEY ("editedBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_parts" ADD CONSTRAINT "group_doc_parts_groupDocId_group_docs_id_fkey" FOREIGN KEY ("groupDocId") REFERENCES "group_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_parts" ADD CONSTRAINT "group_doc_parts_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_doc_parts" ADD CONSTRAINT "group_doc_parts_editedBy_users_id_fkey" FOREIGN KEY ("editedBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_docs" ADD CONSTRAINT "group_docs_groupId_groups_id_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_docs" ADD CONSTRAINT "group_docs_adminId_users_id_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_docs_threads" ADD CONSTRAINT "group_docs_threads_groupDocId_group_docs_id_fkey" FOREIGN KEY ("groupDocId") REFERENCES "group_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_docs_threads" ADD CONSTRAINT "group_docs_threads_memberId_users_id_fkey" FOREIGN KEY ("memberId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_files" ADD CONSTRAINT "group_files_groupId_groups_id_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "group_files" ADD CONSTRAINT "group_files_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "user_urgent_notifications" ADD CONSTRAINT "user_urgent_notifications_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_last_read" ADD CONSTRAINT "user_last_read_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "users_storage" ADD CONSTRAINT "users_storage_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "users_to_groups" ADD CONSTRAINT "users_to_groups_groupId_groups_id_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "users_to_groups" ADD CONSTRAINT "users_to_groups_memberId_users_id_fkey" FOREIGN KEY ("memberId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;