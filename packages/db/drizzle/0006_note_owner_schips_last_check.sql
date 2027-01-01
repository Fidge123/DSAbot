CREATE TABLE "last_check" (
	"user_id" text NOT NULL,
	"server" text NOT NULL,
	"check" jsonb NOT NULL,
	"message" jsonb,
	CONSTRAINT "last_check_pkey" PRIMARY KEY("user_id","server")
);
--> statement-breakpoint
CREATE TABLE "schips" (
	"user_id" text NOT NULL,
	"server" text NOT NULL,
	"value" integer NOT NULL,
	CONSTRAINT "schips_pkey" PRIMARY KEY("user_id","server")
);
--> statement-breakpoint
ALTER TABLE "note" DROP CONSTRAINT "note_pkey";--> statement-breakpoint
ALTER TABLE "note" ADD COLUMN "id" serial PRIMARY KEY NOT NULL;--> statement-breakpoint
ALTER TABLE "note" ADD COLUMN "owner" text;--> statement-breakpoint
ALTER TABLE "note" ADD COLUMN "owner_name" text;--> statement-breakpoint
ALTER TABLE "note" ADD COLUMN "is_private" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "note" ADD CONSTRAINT "note_key_server_owner_unique" UNIQUE NULLS NOT DISTINCT("key","server","owner");