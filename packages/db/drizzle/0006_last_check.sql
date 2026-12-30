CREATE TABLE "last_check" (
	"user_id" text PRIMARY KEY NOT NULL,
	"check" jsonb NOT NULL,
	"message" jsonb
);
