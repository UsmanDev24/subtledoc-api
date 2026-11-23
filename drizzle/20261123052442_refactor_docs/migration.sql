ALTER TABLE "docs_snaps" DROP COLUMN "key_nonce";--> statement-breakpoint
ALTER TABLE "docs" DROP COLUMN "key_nonce";--> statement-breakpoint
ALTER TABLE "docs_snaps" ALTER COLUMN "key" SET DATA TYPE varchar(108) USING "key"::varchar(108);--> statement-breakpoint
ALTER TABLE "docs" ALTER COLUMN "key" SET DATA TYPE varchar(108) USING "key"::varchar(108);