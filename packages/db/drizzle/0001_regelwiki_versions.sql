DROP TABLE "regelwiki" CASCADE;--> statement-breakpoint
DROP TABLE "regelwikibackup" CASCADE;--> statement-breakpoint
CREATE TABLE "regelwiki" (
	"url" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"parents" text[] NOT NULL,
	"last_seen" timestamp NOT NULL,
	"removed_at" timestamp
);
--> statement-breakpoint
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