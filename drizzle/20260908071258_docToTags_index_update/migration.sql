DROP INDEX "docs_to_tags_tagId_index";--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD COLUMN "createdAt" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tags" ADD COLUMN "createdAt" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tags" ADD COLUMN "updatedAt" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_to_tags" DROP CONSTRAINT "docs_to_tags_id";--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD CONSTRAINT "docs_to_tags_id" PRIMARY KEY("tagId","docId");--> statement-breakpoint
ALTER TABLE "docs_snaps" ALTER COLUMN "createdAt" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "docs_to_tags_docId_createdAt_index" ON "docs_to_tags" ("docId","createdAt");--> statement-breakpoint
CREATE INDEX "docs_to_tags_tagId_createdAt_index" ON "docs_to_tags" ("tagId","createdAt" DESC NULLS LAST);