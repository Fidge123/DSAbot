CREATE TYPE "public"."version_source" AS ENUM('crawl', 'wayback');--> statement-breakpoint
ALTER TABLE "regelwiki_version" ADD COLUMN "source" "version_source" DEFAULT 'crawl' NOT NULL;--> statement-breakpoint
ALTER TABLE "regelwiki_version" ADD COLUMN "original_url" text;