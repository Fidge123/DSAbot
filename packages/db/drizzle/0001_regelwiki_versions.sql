DROP TABLE "regelwikibackup" CASCADE;--> statement-breakpoint
ALTER TABLE "regelwiki" DROP COLUMN "html";--> statement-breakpoint
ALTER TABLE "regelwiki" DROP COLUMN "children";--> statement-breakpoint
ALTER TABLE "regelwiki" ADD COLUMN "last_seen" timestamp DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL;--> statement-breakpoint
ALTER TABLE "regelwiki" ALTER COLUMN "last_seen" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "regelwiki" ADD COLUMN "removed_at" timestamp;--> statement-breakpoint
CREATE TABLE "regelwiki_version" (
	"url" text NOT NULL,
	"seen_from" timestamp NOT NULL,
	"changed_after" timestamp,
	"text_hash" text NOT NULL,
	"html" text NOT NULL,
	CONSTRAINT "regelwiki_version_url_seen_from_pk" PRIMARY KEY("url","seen_from")
);
--> statement-breakpoint
ALTER TABLE "regelwiki_version" ADD CONSTRAINT "regelwiki_version_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;