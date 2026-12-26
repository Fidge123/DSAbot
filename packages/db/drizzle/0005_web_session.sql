CREATE TABLE "web_session" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"avatar" text,
	"servers" jsonb NOT NULL,
	"expires_at" timestamp NOT NULL
);
