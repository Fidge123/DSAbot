ALTER TABLE "note" ADD COLUMN "owner" text;--> statement-breakpoint
ALTER TABLE "note" ADD COLUMN "is_private" boolean DEFAULT false NOT NULL;