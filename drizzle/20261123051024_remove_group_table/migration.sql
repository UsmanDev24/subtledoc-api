ALTER TABLE "users_to_groups" DROP CONSTRAINT "users_to_groups_groupId_groups_id_fkey";--> statement-breakpoint
DROP TABLE "activity_logs";--> statement-breakpoint
DROP TABLE "groups";--> statement-breakpoint
DROP TABLE "user_urgent_notifications";--> statement-breakpoint
DROP TABLE "user_last_read";--> statement-breakpoint
DROP TABLE "users_to_groups";