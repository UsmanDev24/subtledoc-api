CREATE TABLE "files" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"size" integer NOT NULL,
	"metadata" bytea NOT NULL,
	"metadata_nonce" varchar(32) NOT NULL,
	"key" varchar(108) NOT NULL,
	"ownerId" uuid NOT NULL,
	"objectId" varchar NOT NULL UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "files_to_docs" (
	"docId" uuid,
	"fileId" uuid,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "files_to_docs_id" PRIMARY KEY("docId","fileId")
);
--> statement-breakpoint
DROP TABLE "docs_files";--> statement-breakpoint
CREATE INDEX "files_to_docs_fileId_createdAt_index" ON "files_to_docs" ("fileId","createdAt" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "files_to_docs" ADD CONSTRAINT "files_to_docs_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "files_to_docs" ADD CONSTRAINT "files_to_docs_fileId_files_id_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;