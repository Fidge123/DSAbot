-- IF NOT EXISTS leaves the existing production database unchanged.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "channel" (
	"id" text PRIMARY KEY NOT NULL,
	"server" text NOT NULL,
	"added_at" timestamp NOT NULL,
	"added_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "note" (
	"key" text NOT NULL,
	"value" bigint NOT NULL,
	"server" text NOT NULL,
	"changed_at" timestamp NOT NULL,
	"changed_by" text NOT NULL,
	CONSTRAINT "note_pkey" PRIMARY KEY("key","server")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "regelwiki" (
	"url" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"html" text NOT NULL,
	"children" text[] NOT NULL,
	"parents" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "regelwikibackup" (
	"url" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"html" text NOT NULL,
	"children" text[] NOT NULL,
	"parents" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "statistic" (
	"id" serial PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"roll_type" text NOT NULL,
	"rolls" integer[] NOT NULL,
	"sides" integer NOT NULL,
	"server" text NOT NULL,
	"created_at" timestamp NOT NULL
);
