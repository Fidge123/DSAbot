CREATE TABLE "artefakt" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"beschreibung" text,
	"art" text,
	"tradition" text,
	"wirkung" text,
	"aktivierung" text,
	"aufbewahrungsort" text,
	"kosten" text,
	"preis" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"anmerkung" text,
	CONSTRAINT "artefakt_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "ausruestung" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"beschreibung" text,
	"regel" text,
	"geeignet_fuer" text,
	"anmerkung" text,
	CONSTRAINT "ausruestung_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "buch" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"alternativtitel" text,
	"art" text,
	"autor" text,
	"format" text,
	"seitenzahl" text,
	"erscheinungsdatum" text,
	"exemplare" text,
	"aufbewahrung" text,
	"verfuegbarkeit" text,
	"sprache" text,
	"inhaltsqualitaet" text,
	"legalitaet" text,
	"gewicht" text,
	"strukturpunkte" text,
	"preis" text,
	"komplexitaet" text,
	"beschreibung" text,
	"voraussetzungen" text,
	"regel" text,
	"besonderheiten" text,
	"anmerkung" text,
	CONSTRAINT "buch_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "elixier" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"wirkung" text,
	"preis" text,
	"rezepttyp" text[] NOT NULL,
	"alternative_namen" text,
	"beschreibung" text,
	"ingredienzien" text,
	"ingredienzien_kosten" text,
	"labor" text,
	"brauschwierigkeit" integer,
	"brauvoraussetzungen" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"hyperpotente_wirkung" text,
	"qualitaetsstufen" text[],
	CONSTRAINT "elixier_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "gegenstand" (
	"ausruestung_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"name" text NOT NULL,
	"gewicht" text,
	"strukturpunkte" text,
	"preis" text,
	"komplexitaet" text,
	CONSTRAINT "gegenstand_ausruestung_id_nr_pk" PRIMARY KEY("ausruestung_id","nr")
);
--> statement-breakpoint
CREATE TABLE "gift" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"stufe" integer,
	"stufe_text" text,
	"art" text,
	"widerstand" text,
	"wirkung" text,
	"beginn" text,
	"dauer" text,
	"preis" text,
	"anmerkung" text,
	"rezepttyp" text[] NOT NULL,
	"alternative_namen" text,
	"beschreibung" text,
	"ingredienzien" text,
	"ingredienzien_kosten" text,
	"labor" text,
	"brauschwierigkeit" integer,
	"brauvoraussetzungen" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"hyperpotente_wirkung" text,
	CONSTRAINT "gift_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "krankheit" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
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
	"alternative_namen" text,
	"beschreibung" text,
	"anmerkung" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	CONSTRAINT "krankheit_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "kreatur" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"alternative_namen" text,
	"groesse" text,
	"gewicht" text,
	"werte" text,
	"mu" integer,
	"kl" integer,
	"in" integer,
	"ch" integer,
	"ff" integer,
	"ge" integer,
	"ko" integer,
	"kk" integer,
	"lep" integer,
	"asp" integer,
	"kap" integer,
	"ini" integer,
	"vw" integer,
	"sk" integer,
	"zk" integer,
	"gs" integer,
	"gs_text" text,
	"rs" integer,
	"be" integer,
	"aktionen" integer,
	"vorteile_nachteile" text,
	"sonderfertigkeiten" text,
	"talente" text,
	"zauber_liturgien" text,
	"anzahl" text,
	"groessenkategorie" text,
	"typus" text,
	"beute" text,
	"kampfverhalten" text,
	"flucht" text,
	"schmerz" text,
	"sonderregeln" text,
	"anmerkung" text,
	CONSTRAINT "kreatur_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "kreaturangriff" (
	"kreatur_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"name" text NOT NULL,
	"at" integer,
	"pa" integer,
	"fk" integer,
	"lz" integer,
	"tp" text,
	"rw" text,
	"text" text NOT NULL,
	CONSTRAINT "kreaturangriff_kreatur_id_nr_pk" PRIMARY KEY("kreatur_id","nr")
);
--> statement-breakpoint
CREATE TABLE "kreaturkunde" (
	"kreatur_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"talent" text NOT NULL,
	"qs" integer NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "kreaturkunde_kreatur_id_nr_pk" PRIMARY KEY("kreatur_id","nr")
);
--> statement-breakpoint
CREATE TABLE "material" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"verfuegbarkeit" text,
	"preis" text,
	"talent" text,
	"anmerkung" text,
	CONSTRAINT "material_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "materialverwendung" (
	"material_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"verwendung" text NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "materialverwendung_material_id_nr_pk" PRIMARY KEY("material_id","nr")
);
--> statement-breakpoint
CREATE TABLE "pflanze" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"pflanzentyp" text[] NOT NULL,
	"alternative_namen" text,
	"beschreibung" text,
	"verbreitung" text,
	"haeufigkeit" text,
	"suchschwierigkeit" integer,
	"bestimmungsschwierigkeit" integer,
	"anwendungen" integer[],
	"wirkung" text,
	"preis" text,
	"rezepte" text,
	"alltagsarzneien" text,
	"haltbarkeit" text,
	"wissen" text,
	"anmerkung" text,
	CONSTRAINT "pflanze_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "pflanzenzubereitung" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"rezepttyp" text[] NOT NULL,
	"beschreibung" text,
	"zutaten" text,
	"hilfsmittel" text,
	"verarbeitungsschwierigkeit" integer,
	"zubereitung" text,
	"haltbarkeit" text,
	"wirkung" text,
	"anmerkung" text,
	CONSTRAINT "pflanzenzubereitung_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "rauschmittel" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"stufe" integer,
	"stufe_text" text,
	"art" text,
	"widerstand" text,
	"wirkung" text,
	"beginn" text,
	"dauer" text,
	"preis" text,
	"anmerkung" text,
	"rezepttyp" text[] NOT NULL,
	"alternative_namen" text,
	"beschreibung" text,
	"ingredienzien" text,
	"ingredienzien_kosten" text,
	"labor" text,
	"brauschwierigkeit" integer,
	"brauvoraussetzungen" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"hyperpotente_wirkung" text,
	"einnahme" text,
	"nebenwirkung" text,
	"ueberdosierung" text,
	"legalitaet" text,
	"sucht" text,
	CONSTRAINT "rauschmittel_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "ruestung" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kategorie" text,
	"rs" integer,
	"be" integer,
	"abzuege" text,
	"gewicht" text,
	"preis" text,
	"komplexitaet" text,
	"vorteil" text,
	"nachteil" text,
	"anmerkung" text,
	CONSTRAINT "ruestung_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "sonderfertigkeit" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"art" text NOT NULL,
	"kategorie" text,
	"typ" text,
	"voraussetzungen" text,
	"regel" text,
	"erweiterte_sonderfertigkeiten" text[] NOT NULL,
	"kampftechniken" text[] NOT NULL,
	"erschwernis" text,
	"traditionsgegenstand" text,
	"asp_kosten_text" text,
	"merkmal" text[] NOT NULL,
	"volumen" integer,
	"volumen_text" text,
	"aspekt" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"anmerkung" text,
	CONSTRAINT "sonderfertigkeit_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "vorteil" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"art" text NOT NULL,
	"tier" boolean NOT NULL,
	"voraussetzungen" text,
	"regel" text,
	"ap_wert" integer,
	"ap_wert_text" text,
	"anmerkung" text,
	CONSTRAINT "vorteil_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "waffe" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"kampftechnik" text,
	"tp" text,
	"leiteigenschaft" "eigenschaft"[],
	"schadensschwelle" integer,
	"attacke_mod" integer,
	"parade_mod" integer,
	"reichweite" text,
	"ladezeit" integer,
	"munition" text,
	"gewicht" text,
	"laenge" text,
	"preis" text,
	"komplexitaet" text,
	"vorteil" text,
	"nachteil" text,
	"anmerkung" text,
	CONSTRAINT "waffe_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "wurfergebnis" (
	"wurftabelle_id" integer NOT NULL,
	"nr" integer NOT NULL,
	"kategorie" text,
	"von" integer NOT NULL,
	"bis" integer NOT NULL,
	"name" text,
	"text" text NOT NULL,
	CONSTRAINT "wurfergebnis_wurftabelle_id_nr_pk" PRIMARY KEY("wurftabelle_id","nr")
);
--> statement-breakpoint
CREATE TABLE "wurftabelle" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"art" text NOT NULL,
	CONSTRAINT "wurftabelle_url_unique" UNIQUE("url")
);
--> statement-breakpoint
ALTER TABLE "liturgieerweiterung" DROP CONSTRAINT "liturgieerweiterung_liturgie_id_liturgie_id_fk";
--> statement-breakpoint
ALTER TABLE "zaubererweiterung" DROP CONSTRAINT "zaubererweiterung_zauber_id_zauber_id_fk";
--> statement-breakpoint
ALTER TABLE "publikation" DROP CONSTRAINT "publikation_url_buch_seite_pk";--> statement-breakpoint
ALTER TABLE "zauber" ADD COLUMN "talent" text;--> statement-breakpoint
ALTER TABLE "zauber" ADD COLUMN "voraussetzungen" text;--> statement-breakpoint
ALTER TABLE "artefakt" ADD CONSTRAINT "artefakt_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ausruestung" ADD CONSTRAINT "ausruestung_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buch" ADD CONSTRAINT "buch_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "elixier" ADD CONSTRAINT "elixier_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gegenstand" ADD CONSTRAINT "gegenstand_ausruestung_id_ausruestung_id_fk" FOREIGN KEY ("ausruestung_id") REFERENCES "public"."ausruestung"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift" ADD CONSTRAINT "gift_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "krankheit" ADD CONSTRAINT "krankheit_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreatur" ADD CONSTRAINT "kreatur_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreaturangriff" ADD CONSTRAINT "kreaturangriff_kreatur_id_kreatur_id_fk" FOREIGN KEY ("kreatur_id") REFERENCES "public"."kreatur"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreaturkunde" ADD CONSTRAINT "kreaturkunde_kreatur_id_kreatur_id_fk" FOREIGN KEY ("kreatur_id") REFERENCES "public"."kreatur"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material" ADD CONSTRAINT "material_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materialverwendung" ADD CONSTRAINT "materialverwendung_material_id_material_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pflanze" ADD CONSTRAINT "pflanze_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pflanzenzubereitung" ADD CONSTRAINT "pflanzenzubereitung_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rauschmittel" ADD CONSTRAINT "rauschmittel_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ruestung" ADD CONSTRAINT "ruestung_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sonderfertigkeit" ADD CONSTRAINT "sonderfertigkeit_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vorteil" ADD CONSTRAINT "vorteil_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waffe" ADD CONSTRAINT "waffe_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wurfergebnis" ADD CONSTRAINT "wurfergebnis_wurftabelle_id_wurftabelle_id_fk" FOREIGN KEY ("wurftabelle_id") REFERENCES "public"."wurftabelle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wurftabelle" ADD CONSTRAINT "wurftabelle_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liturgieerweiterung" ADD CONSTRAINT "liturgieerweiterung_liturgie_id_liturgie_id_fk" FOREIGN KEY ("liturgie_id") REFERENCES "public"."liturgie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zaubererweiterung" ADD CONSTRAINT "zaubererweiterung_zauber_id_zauber_id_fk" FOREIGN KEY ("zauber_id") REFERENCES "public"."zauber"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publikation" ADD CONSTRAINT "publikation_url_buch_auflage_seite_unique" UNIQUE NULLS NOT DISTINCT("url","buch","auflage","seite");