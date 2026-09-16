ALTER TABLE "group_doc_files" DROP CONSTRAINT "group_doc_files_groupDocId_group_docs_id_fkey";--> statement-breakpoint
ALTER TABLE "group_doc_part_comments" DROP CONSTRAINT "group_doc_part_comments_docPartId_group_doc_parts_id_fkey";--> statement-breakpoint
ALTER TABLE "group_doc_part_snaps" DROP CONSTRAINT "group_doc_part_snaps_parentId_group_doc_parts_id_fkey";--> statement-breakpoint
ALTER TABLE "group_doc_parts" DROP CONSTRAINT "group_doc_parts_groupDocId_group_docs_id_fkey";--> statement-breakpoint
ALTER TABLE "group_docs_threads" DROP CONSTRAINT "group_docs_threads_groupDocId_group_docs_id_fkey";--> statement-breakpoint
DROP TABLE "group_admins_threads";--> statement-breakpoint
DROP TABLE "group_doc_files";--> statement-breakpoint
DROP TABLE "group_doc_part_comments";--> statement-breakpoint
DROP TABLE "group_doc_part_snaps";--> statement-breakpoint
DROP TABLE "group_doc_parts";--> statement-breakpoint
DROP TABLE "group_docs";--> statement-breakpoint
DROP TABLE "group_docs_threads";--> statement-breakpoint
DROP TABLE "group_files";--> statement-breakpoint
ALTER TABLE "user_keys" ALTER COLUMN "kdfSalt" SET DATA TYPE varchar(32) USING "kdfSalt"::varchar(32);