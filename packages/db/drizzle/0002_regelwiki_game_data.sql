CREATE TYPE "public"."eigenschaft" AS ENUM('MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK');--> statement-breakpoint
CREATE TYPE "public"."steigerungsfaktor" AS ENUM('A', 'B', 'C', 'D', 'E');--> statement-breakpoint
CREATE TABLE "kampftechnik" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"kategorie" text,
	"leiteigenschaft" "eigenschaft"[],
	"besonderheiten" text,
	"steigerungsfaktor" "steigerungsfaktor",
	CONSTRAINT "kampftechnik_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "liturgie" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"art" text NOT NULL,
	"probe" "eigenschaft"[],
	"probe_modifikator" text,
	"probe_text" text,
	"wirkung" text,
	"reichweite" text,
	"wirkungsdauer" text,
	"zielkategorie" text[] NOT NULL,
	"verbreitung" text[] NOT NULL,
	"steigerungsfaktor" "steigerungsfaktor",
	"anmerkung" text,
	"liturgiedauer" text,
	"kap_kosten_text" text,
	"kap_kosten" integer,
	"kap_kosten_pro" integer,
	"kap_kosten_intervall" text,
	"kap_kosten_permanent" integer,
	"kosten_modifizierbar" boolean,
	CONSTRAINT "liturgie_art_name_unique" UNIQUE("art","name")
);
--> statement-breakpoint
CREATE TABLE "liturgieerweiterung" (
	"liturgie_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"name" text NOT NULL,
	"fw" integer NOT NULL,
	"ap" integer NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "liturgieerweiterung_liturgie_id_nr_pk" PRIMARY KEY("liturgie_id","nr")
);
--> statement-breakpoint
CREATE TABLE "publikation" (
	"url" text NOT NULL,
	"buch" text NOT NULL,
	"auflage" integer,
	"seite" text NOT NULL,
	CONSTRAINT "publikation_url_buch_seite_pk" PRIMARY KEY("url","buch","seite")
);
--> statement-breakpoint
CREATE TABLE "talent" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"kategorie" text,
	"probe" "eigenschaft"[],
	"probe_modifikator" text,
	"probe_text" text,
	"anwendungsgebiete" text[] NOT NULL,
	"belastung" text,
	"belastung_text" text,
	"werkzeuge" text,
	"qualitaet" text,
	"misslungene_probe" text,
	"kritischer_erfolg" text,
	"patzer" text,
	"steigerungsfaktor" "steigerungsfaktor",
	CONSTRAINT "talent_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "zauber" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"art" text NOT NULL,
	"probe" "eigenschaft"[],
	"probe_modifikator" text,
	"probe_text" text,
	"wirkung" text,
	"reichweite" text,
	"wirkungsdauer" text,
	"zielkategorie" text[] NOT NULL,
	"verbreitung" text[] NOT NULL,
	"steigerungsfaktor" "steigerungsfaktor",
	"anmerkung" text,
	"zauberdauer" text,
	"asp_kosten_text" text,
	"asp_kosten" integer,
	"asp_kosten_pro" integer,
	"asp_kosten_intervall" text,
	"asp_kosten_permanent" integer,
	"kosten_modifizierbar" boolean,
	"merkmal" text[] NOT NULL,
	"reversalis" text,
	CONSTRAINT "zauber_art_name_unique" UNIQUE("art","name")
);
--> statement-breakpoint
CREATE TABLE "zaubererweiterung" (
	"zauber_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"name" text NOT NULL,
	"fw" integer NOT NULL,
	"ap" integer NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "zaubererweiterung_zauber_id_nr_pk" PRIMARY KEY("zauber_id","nr")
);
--> statement-breakpoint
ALTER TABLE "kampftechnik" ADD CONSTRAINT "kampftechnik_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liturgie" ADD CONSTRAINT "liturgie_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liturgieerweiterung" ADD CONSTRAINT "liturgieerweiterung_liturgie_id_liturgie_id_fk" FOREIGN KEY ("liturgie_id") REFERENCES "public"."liturgie"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publikation" ADD CONSTRAINT "publikation_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "talent" ADD CONSTRAINT "talent_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zauber" ADD CONSTRAINT "zauber_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zaubererweiterung" ADD CONSTRAINT "zaubererweiterung_zauber_id_zauber_id_fk" FOREIGN KEY ("zauber_id") REFERENCES "public"."zauber"("id") ON DELETE no action ON UPDATE no action;