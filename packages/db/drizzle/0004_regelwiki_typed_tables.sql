CREATE TABLE "elixier" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"wirkung" text,
	"kosten" text,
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
	"kosten" text,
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
	"verarbeitet" text,
	"preis" text,
	"rezepte" text,
	"alltagsarzneien" text,
	"haltbarkeit" text,
	"wissen" text,
	"anmerkung" text,
	CONSTRAINT "pflanze_name_unique" UNIQUE("name")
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
	"asp_kosten" text,
	"merkmal" text,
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
ALTER TABLE "elixier" ADD CONSTRAINT "elixier_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift" ADD CONSTRAINT "gift_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "krankheit" ADD CONSTRAINT "krankheit_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreatur" ADD CONSTRAINT "kreatur_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreaturangriff" ADD CONSTRAINT "kreaturangriff_kreatur_id_kreatur_id_fk" FOREIGN KEY ("kreatur_id") REFERENCES "public"."kreatur"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kreaturkunde" ADD CONSTRAINT "kreaturkunde_kreatur_id_kreatur_id_fk" FOREIGN KEY ("kreatur_id") REFERENCES "public"."kreatur"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pflanze" ADD CONSTRAINT "pflanze_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ruestung" ADD CONSTRAINT "ruestung_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sonderfertigkeit" ADD CONSTRAINT "sonderfertigkeit_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vorteil" ADD CONSTRAINT "vorteil_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waffe" ADD CONSTRAINT "waffe_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wurfergebnis" ADD CONSTRAINT "wurfergebnis_wurftabelle_id_wurftabelle_id_fk" FOREIGN KEY ("wurftabelle_id") REFERENCES "public"."wurftabelle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wurftabelle" ADD CONSTRAINT "wurftabelle_url_regelwiki_url_fk" FOREIGN KEY ("url") REFERENCES "public"."regelwiki"("url") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liturgieerweiterung" ADD CONSTRAINT "liturgieerweiterung_liturgie_id_liturgie_id_fk" FOREIGN KEY ("liturgie_id") REFERENCES "public"."liturgie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zaubererweiterung" ADD CONSTRAINT "zaubererweiterung_zauber_id_zauber_id_fk" FOREIGN KEY ("zauber_id") REFERENCES "public"."zauber"("id") ON DELETE cascade ON UPDATE no action;