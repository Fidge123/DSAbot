--
-- PostgreSQL database dump
--

\restrict ktPbX3yAdjcemoRaa77rzJx0cC2Sr20EhaRvWo6zCbNyrXk1EPt4nt1blJvHYN8

-- Dumped from database version 18.7 (Debian 18.7-1.pgdg13+5)
-- Dumped by pg_dump version 18.7 (Debian 18.7-1.pgdg13+5)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: eigenschaft; Type: TYPE; Schema: public; Owner: dsabot
--

CREATE TYPE public.eigenschaft AS ENUM (
    'MU',
    'KL',
    'IN',
    'CH',
    'FF',
    'GE',
    'KO',
    'KK'
);


ALTER TYPE public.eigenschaft OWNER TO dsabot;

--
-- Name: steigerungsfaktor; Type: TYPE; Schema: public; Owner: dsabot
--

CREATE TYPE public.steigerungsfaktor AS ENUM (
    'A',
    'B',
    'C',
    'D',
    'E'
);


ALTER TYPE public.steigerungsfaktor OWNER TO dsabot;

--
-- Name: version_source; Type: TYPE; Schema: public; Owner: dsabot
--

CREATE TYPE public.version_source AS ENUM (
    'crawl',
    'wayback'
);


ALTER TYPE public.version_source OWNER TO dsabot;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: channel; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.channel (
    id text NOT NULL,
    server text NOT NULL,
    added_at timestamp without time zone NOT NULL,
    added_by text NOT NULL
);


ALTER TABLE public.channel OWNER TO dsabot;

--
-- Name: elixier; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.elixier (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    wirkung text,
    kosten text,
    rezepttyp text[] NOT NULL,
    alternative_namen text,
    beschreibung text,
    ingredienzien text,
    ingredienzien_kosten text,
    labor text,
    brauschwierigkeit integer,
    brauvoraussetzungen text,
    ap_wert integer,
    ap_wert_text text,
    hyperpotente_wirkung text,
    qualitaetsstufen text[]
);


ALTER TABLE public.elixier OWNER TO dsabot;

--
-- Name: elixier_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.elixier_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.elixier_id_seq OWNER TO dsabot;

--
-- Name: elixier_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.elixier_id_seq OWNED BY public.elixier.id;


--
-- Name: gift; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.gift (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    kategorie text,
    stufe integer,
    stufe_text text,
    art text,
    widerstand text,
    wirkung text,
    beginn text,
    dauer text,
    kosten text,
    anmerkung text,
    rezepttyp text[] NOT NULL,
    alternative_namen text,
    beschreibung text,
    ingredienzien text,
    ingredienzien_kosten text,
    labor text,
    brauschwierigkeit integer,
    brauvoraussetzungen text,
    ap_wert integer,
    ap_wert_text text,
    hyperpotente_wirkung text
);


ALTER TABLE public.gift OWNER TO dsabot;

--
-- Name: gift_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.gift_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.gift_id_seq OWNER TO dsabot;

--
-- Name: gift_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.gift_id_seq OWNED BY public.gift.id;


--
-- Name: kampftechnik; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.kampftechnik (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    name_en text,
    kategorie text,
    leiteigenschaft public.eigenschaft[],
    besonderheiten text,
    steigerungsfaktor public.steigerungsfaktor
);


ALTER TABLE public.kampftechnik OWNER TO dsabot;

--
-- Name: kampftechnik_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.kampftechnik_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.kampftechnik_id_seq OWNER TO dsabot;

--
-- Name: kampftechnik_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.kampftechnik_id_seq OWNED BY public.kampftechnik.id;


--
-- Name: krankheit; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.krankheit (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    kategorie text,
    stufe integer,
    widerstand text,
    verlauf text,
    inkubationszeit text,
    schaden text,
    dauer text,
    ursachen text,
    behandlung text,
    gegenmittel text,
    alternative_namen text,
    beschreibung text,
    anmerkung text,
    ap_wert integer,
    ap_wert_text text
);


ALTER TABLE public.krankheit OWNER TO dsabot;

--
-- Name: krankheit_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.krankheit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.krankheit_id_seq OWNER TO dsabot;

--
-- Name: krankheit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.krankheit_id_seq OWNED BY public.krankheit.id;


--
-- Name: kreatur; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.kreatur (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    kategorie text,
    alternative_namen text,
    groesse text,
    gewicht text,
    werte text,
    mu integer,
    kl integer,
    "in" integer,
    ch integer,
    ff integer,
    ge integer,
    ko integer,
    kk integer,
    lep integer,
    asp integer,
    kap integer,
    ini integer,
    vw integer,
    sk integer,
    zk integer,
    gs integer,
    gs_text text,
    rs integer,
    be integer,
    aktionen integer,
    vorteile_nachteile text,
    sonderfertigkeiten text,
    talente text,
    zauber_liturgien text,
    anzahl text,
    groessenkategorie text,
    typus text,
    beute text,
    kampfverhalten text,
    flucht text,
    schmerz text,
    sonderregeln text,
    anmerkung text
);


ALTER TABLE public.kreatur OWNER TO dsabot;

--
-- Name: kreatur_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.kreatur_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.kreatur_id_seq OWNER TO dsabot;

--
-- Name: kreatur_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.kreatur_id_seq OWNED BY public.kreatur.id;


--
-- Name: kreaturangriff; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.kreaturangriff (
    kreatur_id integer NOT NULL,
    nr integer NOT NULL,
    name text NOT NULL,
    at integer,
    pa integer,
    fk integer,
    lz integer,
    tp text,
    rw text,
    text text NOT NULL
);


ALTER TABLE public.kreaturangriff OWNER TO dsabot;

--
-- Name: kreaturkunde; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.kreaturkunde (
    kreatur_id integer NOT NULL,
    nr integer NOT NULL,
    talent text NOT NULL,
    qs integer NOT NULL,
    text text NOT NULL
);


ALTER TABLE public.kreaturkunde OWNER TO dsabot;

--
-- Name: liturgie; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.liturgie (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    name_en text,
    art text NOT NULL,
    probe public.eigenschaft[],
    probe_modifikator text,
    probe_text text,
    wirkung text,
    reichweite text,
    wirkungsdauer text,
    zielkategorie text[] NOT NULL,
    verbreitung text[] NOT NULL,
    steigerungsfaktor public.steigerungsfaktor,
    anmerkung text,
    liturgiedauer text,
    kap_kosten_text text,
    kap_kosten integer,
    kap_kosten_pro integer,
    kap_kosten_intervall text,
    kap_kosten_permanent integer,
    kosten_modifizierbar boolean
);


ALTER TABLE public.liturgie OWNER TO dsabot;

--
-- Name: liturgie_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.liturgie_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.liturgie_id_seq OWNER TO dsabot;

--
-- Name: liturgie_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.liturgie_id_seq OWNED BY public.liturgie.id;


--
-- Name: liturgieerweiterung; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.liturgieerweiterung (
    liturgie_id integer NOT NULL,
    nr integer NOT NULL,
    name text NOT NULL,
    fw integer NOT NULL,
    ap integer NOT NULL,
    text text NOT NULL
);


ALTER TABLE public.liturgieerweiterung OWNER TO dsabot;

--
-- Name: note; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.note (
    key text NOT NULL,
    value bigint NOT NULL,
    server text NOT NULL,
    changed_at timestamp without time zone NOT NULL,
    changed_by text NOT NULL
);


ALTER TABLE public.note OWNER TO dsabot;

--
-- Name: pflanze; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.pflanze (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    pflanzentyp text[] NOT NULL,
    alternative_namen text,
    beschreibung text,
    verbreitung text,
    haeufigkeit text,
    suchschwierigkeit integer,
    bestimmungsschwierigkeit integer,
    anwendungen integer[],
    wirkung text,
    verarbeitet text,
    preis text,
    rezepte text,
    alltagsarzneien text,
    haltbarkeit text,
    wissen text,
    anmerkung text
);


ALTER TABLE public.pflanze OWNER TO dsabot;

--
-- Name: pflanze_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.pflanze_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.pflanze_id_seq OWNER TO dsabot;

--
-- Name: pflanze_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.pflanze_id_seq OWNED BY public.pflanze.id;


--
-- Name: publikation; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.publikation (
    url text NOT NULL,
    buch text NOT NULL,
    auflage integer,
    seite text NOT NULL
);


ALTER TABLE public.publikation OWNER TO dsabot;

--
-- Name: regelwiki; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.regelwiki (
    url text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    parents text[] NOT NULL,
    last_seen timestamp without time zone NOT NULL,
    removed_at timestamp without time zone
);


ALTER TABLE public.regelwiki OWNER TO dsabot;

--
-- Name: regelwiki_version; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.regelwiki_version (
    url text NOT NULL,
    seen_from timestamp without time zone NOT NULL,
    changed_after timestamp without time zone,
    text_hash text NOT NULL,
    html text NOT NULL,
    source public.version_source DEFAULT 'crawl'::public.version_source NOT NULL,
    original_url text
);


ALTER TABLE public.regelwiki_version OWNER TO dsabot;

--
-- Name: ruestung; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.ruestung (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    kategorie text,
    rs integer,
    be integer,
    abzuege text,
    gewicht text,
    preis text,
    komplexitaet text,
    vorteil text,
    nachteil text,
    anmerkung text
);


ALTER TABLE public.ruestung OWNER TO dsabot;

--
-- Name: ruestung_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.ruestung_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ruestung_id_seq OWNER TO dsabot;

--
-- Name: ruestung_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.ruestung_id_seq OWNED BY public.ruestung.id;


--
-- Name: sonderfertigkeit; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.sonderfertigkeit (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    art text NOT NULL,
    kategorie text,
    typ text,
    voraussetzungen text,
    regel text,
    erweiterte_sonderfertigkeiten text[] NOT NULL,
    kampftechniken text[] NOT NULL,
    erschwernis text,
    asp_kosten text,
    merkmal text,
    volumen integer,
    volumen_text text,
    aspekt text,
    ap_wert integer,
    ap_wert_text text,
    anmerkung text
);


ALTER TABLE public.sonderfertigkeit OWNER TO dsabot;

--
-- Name: sonderfertigkeit_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.sonderfertigkeit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sonderfertigkeit_id_seq OWNER TO dsabot;

--
-- Name: sonderfertigkeit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.sonderfertigkeit_id_seq OWNED BY public.sonderfertigkeit.id;


--
-- Name: statistic; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.statistic (
    id integer NOT NULL,
    "user" text NOT NULL,
    roll_type text NOT NULL,
    rolls integer[] NOT NULL,
    sides integer NOT NULL,
    server text NOT NULL,
    created_at timestamp without time zone NOT NULL
);


ALTER TABLE public.statistic OWNER TO dsabot;

--
-- Name: statistic_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.statistic_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.statistic_id_seq OWNER TO dsabot;

--
-- Name: statistic_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.statistic_id_seq OWNED BY public.statistic.id;


--
-- Name: talent; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.talent (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    name_en text,
    kategorie text,
    probe public.eigenschaft[],
    probe_modifikator text,
    probe_text text,
    anwendungsgebiete text[] NOT NULL,
    belastung text,
    belastung_text text,
    werkzeuge text,
    qualitaet text,
    misslungene_probe text,
    kritischer_erfolg text,
    patzer text,
    steigerungsfaktor public.steigerungsfaktor
);


ALTER TABLE public.talent OWNER TO dsabot;

--
-- Name: talent_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.talent_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.talent_id_seq OWNER TO dsabot;

--
-- Name: talent_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.talent_id_seq OWNED BY public.talent.id;


--
-- Name: vorteil; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.vorteil (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    art text NOT NULL,
    tier boolean NOT NULL,
    voraussetzungen text,
    regel text,
    ap_wert integer,
    ap_wert_text text,
    anmerkung text
);


ALTER TABLE public.vorteil OWNER TO dsabot;

--
-- Name: vorteil_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.vorteil_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vorteil_id_seq OWNER TO dsabot;

--
-- Name: vorteil_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.vorteil_id_seq OWNED BY public.vorteil.id;


--
-- Name: waffe; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.waffe (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    kampftechnik text,
    tp text,
    leiteigenschaft public.eigenschaft[],
    schadensschwelle integer,
    attacke_mod integer,
    parade_mod integer,
    reichweite text,
    ladezeit integer,
    munition text,
    gewicht text,
    laenge text,
    preis text,
    komplexitaet text,
    vorteil text,
    nachteil text,
    anmerkung text
);


ALTER TABLE public.waffe OWNER TO dsabot;

--
-- Name: waffe_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.waffe_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.waffe_id_seq OWNER TO dsabot;

--
-- Name: waffe_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.waffe_id_seq OWNED BY public.waffe.id;


--
-- Name: wurfergebnis; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.wurfergebnis (
    wurftabelle_id integer NOT NULL,
    nr integer NOT NULL,
    kategorie text,
    von integer NOT NULL,
    bis integer NOT NULL,
    name text,
    text text NOT NULL
);


ALTER TABLE public.wurfergebnis OWNER TO dsabot;

--
-- Name: wurftabelle; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.wurftabelle (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    art text NOT NULL
);


ALTER TABLE public.wurftabelle OWNER TO dsabot;

--
-- Name: wurftabelle_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.wurftabelle_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.wurftabelle_id_seq OWNER TO dsabot;

--
-- Name: wurftabelle_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.wurftabelle_id_seq OWNED BY public.wurftabelle.id;


--
-- Name: zauber; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.zauber (
    id integer NOT NULL,
    url text NOT NULL,
    name text NOT NULL,
    name_en text,
    art text NOT NULL,
    probe public.eigenschaft[],
    probe_modifikator text,
    probe_text text,
    wirkung text,
    reichweite text,
    wirkungsdauer text,
    zielkategorie text[] NOT NULL,
    verbreitung text[] NOT NULL,
    steigerungsfaktor public.steigerungsfaktor,
    anmerkung text,
    zauberdauer text,
    asp_kosten_text text,
    asp_kosten integer,
    asp_kosten_pro integer,
    asp_kosten_intervall text,
    asp_kosten_permanent integer,
    kosten_modifizierbar boolean,
    merkmal text[] NOT NULL,
    reversalis text
);


ALTER TABLE public.zauber OWNER TO dsabot;

--
-- Name: zauber_id_seq; Type: SEQUENCE; Schema: public; Owner: dsabot
--

CREATE SEQUENCE public.zauber_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.zauber_id_seq OWNER TO dsabot;

--
-- Name: zauber_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: dsabot
--

ALTER SEQUENCE public.zauber_id_seq OWNED BY public.zauber.id;


--
-- Name: zaubererweiterung; Type: TABLE; Schema: public; Owner: dsabot
--

CREATE TABLE public.zaubererweiterung (
    zauber_id integer NOT NULL,
    nr integer NOT NULL,
    name text NOT NULL,
    fw integer NOT NULL,
    ap integer NOT NULL,
    text text NOT NULL
);


ALTER TABLE public.zaubererweiterung OWNER TO dsabot;

--
-- Name: elixier id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.elixier ALTER COLUMN id SET DEFAULT nextval('public.elixier_id_seq'::regclass);


--
-- Name: gift id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.gift ALTER COLUMN id SET DEFAULT nextval('public.gift_id_seq'::regclass);


--
-- Name: kampftechnik id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kampftechnik ALTER COLUMN id SET DEFAULT nextval('public.kampftechnik_id_seq'::regclass);


--
-- Name: krankheit id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.krankheit ALTER COLUMN id SET DEFAULT nextval('public.krankheit_id_seq'::regclass);


--
-- Name: kreatur id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreatur ALTER COLUMN id SET DEFAULT nextval('public.kreatur_id_seq'::regclass);


--
-- Name: liturgie id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgie ALTER COLUMN id SET DEFAULT nextval('public.liturgie_id_seq'::regclass);


--
-- Name: pflanze id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.pflanze ALTER COLUMN id SET DEFAULT nextval('public.pflanze_id_seq'::regclass);


--
-- Name: ruestung id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.ruestung ALTER COLUMN id SET DEFAULT nextval('public.ruestung_id_seq'::regclass);


--
-- Name: sonderfertigkeit id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.sonderfertigkeit ALTER COLUMN id SET DEFAULT nextval('public.sonderfertigkeit_id_seq'::regclass);


--
-- Name: statistic id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.statistic ALTER COLUMN id SET DEFAULT nextval('public.statistic_id_seq'::regclass);


--
-- Name: talent id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.talent ALTER COLUMN id SET DEFAULT nextval('public.talent_id_seq'::regclass);


--
-- Name: vorteil id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.vorteil ALTER COLUMN id SET DEFAULT nextval('public.vorteil_id_seq'::regclass);


--
-- Name: waffe id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.waffe ALTER COLUMN id SET DEFAULT nextval('public.waffe_id_seq'::regclass);


--
-- Name: wurftabelle id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurftabelle ALTER COLUMN id SET DEFAULT nextval('public.wurftabelle_id_seq'::regclass);


--
-- Name: zauber id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zauber ALTER COLUMN id SET DEFAULT nextval('public.zauber_id_seq'::regclass);


--
-- Name: channel channel_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.channel
    ADD CONSTRAINT channel_pkey PRIMARY KEY (id);


--
-- Name: elixier elixier_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.elixier
    ADD CONSTRAINT elixier_name_unique UNIQUE (name);


--
-- Name: elixier elixier_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.elixier
    ADD CONSTRAINT elixier_pkey PRIMARY KEY (id);


--
-- Name: gift gift_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.gift
    ADD CONSTRAINT gift_name_unique UNIQUE (name);


--
-- Name: gift gift_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.gift
    ADD CONSTRAINT gift_pkey PRIMARY KEY (id);


--
-- Name: kampftechnik kampftechnik_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kampftechnik
    ADD CONSTRAINT kampftechnik_name_unique UNIQUE (name);


--
-- Name: kampftechnik kampftechnik_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kampftechnik
    ADD CONSTRAINT kampftechnik_pkey PRIMARY KEY (id);


--
-- Name: krankheit krankheit_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.krankheit
    ADD CONSTRAINT krankheit_name_unique UNIQUE (name);


--
-- Name: krankheit krankheit_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.krankheit
    ADD CONSTRAINT krankheit_pkey PRIMARY KEY (id);


--
-- Name: kreatur kreatur_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreatur
    ADD CONSTRAINT kreatur_pkey PRIMARY KEY (id);


--
-- Name: kreatur kreatur_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreatur
    ADD CONSTRAINT kreatur_url_unique UNIQUE (url);


--
-- Name: kreaturangriff kreaturangriff_kreatur_id_nr_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreaturangriff
    ADD CONSTRAINT kreaturangriff_kreatur_id_nr_pk PRIMARY KEY (kreatur_id, nr);


--
-- Name: kreaturkunde kreaturkunde_kreatur_id_nr_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreaturkunde
    ADD CONSTRAINT kreaturkunde_kreatur_id_nr_pk PRIMARY KEY (kreatur_id, nr);


--
-- Name: liturgie liturgie_art_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgie
    ADD CONSTRAINT liturgie_art_name_unique UNIQUE (art, name);


--
-- Name: liturgie liturgie_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgie
    ADD CONSTRAINT liturgie_pkey PRIMARY KEY (id);


--
-- Name: liturgieerweiterung liturgieerweiterung_liturgie_id_nr_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgieerweiterung
    ADD CONSTRAINT liturgieerweiterung_liturgie_id_nr_pk PRIMARY KEY (liturgie_id, nr);


--
-- Name: note note_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.note
    ADD CONSTRAINT note_pkey PRIMARY KEY (key, server);


--
-- Name: pflanze pflanze_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.pflanze
    ADD CONSTRAINT pflanze_name_unique UNIQUE (name);


--
-- Name: pflanze pflanze_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.pflanze
    ADD CONSTRAINT pflanze_pkey PRIMARY KEY (id);


--
-- Name: publikation publikation_url_buch_seite_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.publikation
    ADD CONSTRAINT publikation_url_buch_seite_pk PRIMARY KEY (url, buch, seite);


--
-- Name: regelwiki regelwiki_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.regelwiki
    ADD CONSTRAINT regelwiki_pkey PRIMARY KEY (url);


--
-- Name: regelwiki_version regelwiki_version_url_seen_from_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.regelwiki_version
    ADD CONSTRAINT regelwiki_version_url_seen_from_pk PRIMARY KEY (url, seen_from);


--
-- Name: ruestung ruestung_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.ruestung
    ADD CONSTRAINT ruestung_pkey PRIMARY KEY (id);


--
-- Name: ruestung ruestung_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.ruestung
    ADD CONSTRAINT ruestung_url_unique UNIQUE (url);


--
-- Name: sonderfertigkeit sonderfertigkeit_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.sonderfertigkeit
    ADD CONSTRAINT sonderfertigkeit_pkey PRIMARY KEY (id);


--
-- Name: sonderfertigkeit sonderfertigkeit_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.sonderfertigkeit
    ADD CONSTRAINT sonderfertigkeit_url_unique UNIQUE (url);


--
-- Name: statistic statistic_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.statistic
    ADD CONSTRAINT statistic_pkey PRIMARY KEY (id);


--
-- Name: talent talent_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.talent
    ADD CONSTRAINT talent_name_unique UNIQUE (name);


--
-- Name: talent talent_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.talent
    ADD CONSTRAINT talent_pkey PRIMARY KEY (id);


--
-- Name: vorteil vorteil_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.vorteil
    ADD CONSTRAINT vorteil_pkey PRIMARY KEY (id);


--
-- Name: vorteil vorteil_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.vorteil
    ADD CONSTRAINT vorteil_url_unique UNIQUE (url);


--
-- Name: waffe waffe_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.waffe
    ADD CONSTRAINT waffe_pkey PRIMARY KEY (id);


--
-- Name: waffe waffe_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.waffe
    ADD CONSTRAINT waffe_url_unique UNIQUE (url);


--
-- Name: wurfergebnis wurfergebnis_wurftabelle_id_nr_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurfergebnis
    ADD CONSTRAINT wurfergebnis_wurftabelle_id_nr_pk PRIMARY KEY (wurftabelle_id, nr);


--
-- Name: wurftabelle wurftabelle_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurftabelle
    ADD CONSTRAINT wurftabelle_pkey PRIMARY KEY (id);


--
-- Name: wurftabelle wurftabelle_url_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurftabelle
    ADD CONSTRAINT wurftabelle_url_unique UNIQUE (url);


--
-- Name: zauber zauber_art_name_unique; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zauber
    ADD CONSTRAINT zauber_art_name_unique UNIQUE (art, name);


--
-- Name: zauber zauber_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zauber
    ADD CONSTRAINT zauber_pkey PRIMARY KEY (id);


--
-- Name: zaubererweiterung zaubererweiterung_zauber_id_nr_pk; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zaubererweiterung
    ADD CONSTRAINT zaubererweiterung_zauber_id_nr_pk PRIMARY KEY (zauber_id, nr);


--
-- Name: elixier elixier_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.elixier
    ADD CONSTRAINT elixier_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: gift gift_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.gift
    ADD CONSTRAINT gift_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: kampftechnik kampftechnik_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kampftechnik
    ADD CONSTRAINT kampftechnik_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: krankheit krankheit_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.krankheit
    ADD CONSTRAINT krankheit_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: kreatur kreatur_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreatur
    ADD CONSTRAINT kreatur_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: kreaturangriff kreaturangriff_kreatur_id_kreatur_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreaturangriff
    ADD CONSTRAINT kreaturangriff_kreatur_id_kreatur_id_fk FOREIGN KEY (kreatur_id) REFERENCES public.kreatur(id) ON DELETE CASCADE;


--
-- Name: kreaturkunde kreaturkunde_kreatur_id_kreatur_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.kreaturkunde
    ADD CONSTRAINT kreaturkunde_kreatur_id_kreatur_id_fk FOREIGN KEY (kreatur_id) REFERENCES public.kreatur(id) ON DELETE CASCADE;


--
-- Name: liturgie liturgie_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgie
    ADD CONSTRAINT liturgie_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: liturgieerweiterung liturgieerweiterung_liturgie_id_liturgie_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.liturgieerweiterung
    ADD CONSTRAINT liturgieerweiterung_liturgie_id_liturgie_id_fk FOREIGN KEY (liturgie_id) REFERENCES public.liturgie(id) ON DELETE CASCADE;


--
-- Name: pflanze pflanze_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.pflanze
    ADD CONSTRAINT pflanze_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: publikation publikation_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.publikation
    ADD CONSTRAINT publikation_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: regelwiki_version regelwiki_version_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.regelwiki_version
    ADD CONSTRAINT regelwiki_version_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: ruestung ruestung_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.ruestung
    ADD CONSTRAINT ruestung_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: sonderfertigkeit sonderfertigkeit_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.sonderfertigkeit
    ADD CONSTRAINT sonderfertigkeit_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: talent talent_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.talent
    ADD CONSTRAINT talent_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: vorteil vorteil_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.vorteil
    ADD CONSTRAINT vorteil_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: waffe waffe_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.waffe
    ADD CONSTRAINT waffe_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: wurfergebnis wurfergebnis_wurftabelle_id_wurftabelle_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurfergebnis
    ADD CONSTRAINT wurfergebnis_wurftabelle_id_wurftabelle_id_fk FOREIGN KEY (wurftabelle_id) REFERENCES public.wurftabelle(id) ON DELETE CASCADE;


--
-- Name: wurftabelle wurftabelle_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.wurftabelle
    ADD CONSTRAINT wurftabelle_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: zauber zauber_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zauber
    ADD CONSTRAINT zauber_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- Name: zaubererweiterung zaubererweiterung_zauber_id_zauber_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.zaubererweiterung
    ADD CONSTRAINT zaubererweiterung_zauber_id_zauber_id_fk FOREIGN KEY (zauber_id) REFERENCES public.zauber(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict ktPbX3yAdjcemoRaa77rzJx0cC2Sr20EhaRvWo6zCbNyrXk1EPt4nt1blJvHYN8

