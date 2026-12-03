ALTER TABLE "login_attempts" ALTER COLUMN "ip_address" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "attachments" ADD COLUMN "is_transcript_back" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Until now the second uploaded transcript file was the back side
UPDATE "attachments" a SET "is_transcript_back" = true
WHERE a."document_type" = 'transcript' AND EXISTS (
	SELECT 1 FROM "attachments" b
	WHERE b."application_id" = a."application_id" AND b."document_type" = 'transcript' AND b."id" < a."id"
);
