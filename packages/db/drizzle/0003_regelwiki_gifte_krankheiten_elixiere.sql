CREATE TABLE "elixier" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"wirkung" text,
	"rezepttyp" text[] NOT NULL,
	"beschreibung" text,
	"ingredienzien" text,
	"ingredienzien_kosten" text,
	"labor" text,
	"brauschwierigkeit" integer,
	"brauvoraussetzungen" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"qualitaetsstufen" text[],
	"hyperpotente_wirkung" text,
	CONSTRAINT "elixier_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "gift" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"kategorie" text,
	"stufe" integer,
	"stufe_text" text,
	"art" text,
	"widerstand" text,
	"wirkung" text,
	"beginn" text,
	"dauer" text,
	"kosten" text,
	"anmerkung" text,
	"rezepttyp" text[] NOT NULL,
	"beschreibung" text,
	"ingredienzien" text,
	"ingredienzien_kosten" text,
	"labor" text,
	"brauschwierigkeit" integer,
	"brauvoraussetzungen" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"qualitaetsstufen" text[],
	"hyperpotente_wirkung" text,
	CONSTRAINT "gift_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "krankheit" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"kategorie" text,
	"stufe" integer,
	"widerstand" text,
	"verlauf" text,
	"inkubationszeit" text,
	"schaden" text,
	"dauer" text,
	"ursachen" text,
	"behandlung" text,
	"gegenmittel" text,
	CONSTRAINT "krankheit_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "elixier" ADD CONSTRAINT "elixier_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift" ADD CONSTRAINT "gift_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "krankheit" ADD CONSTRAINT "krankheit_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;