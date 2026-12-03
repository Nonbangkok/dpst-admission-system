DROP INDEX "applications_announcement_order_unique";--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "sessions_revoked_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "applications_announcement_order_unique" ON "applications" USING btree ("announcement_order") WHERE "applications"."status" <> 'draft';