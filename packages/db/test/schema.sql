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
    html text NOT NULL
);


ALTER TABLE public.regelwiki_version OWNER TO dsabot;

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
-- Name: statistic id; Type: DEFAULT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.statistic ALTER COLUMN id SET DEFAULT nextval('public.statistic_id_seq'::regclass);


--
-- Name: channel channel_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.channel
    ADD CONSTRAINT channel_pkey PRIMARY KEY (id);


--
-- Name: note note_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.note
    ADD CONSTRAINT note_pkey PRIMARY KEY (key, server);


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
-- Name: statistic statistic_pkey; Type: CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.statistic
    ADD CONSTRAINT statistic_pkey PRIMARY KEY (id);


--
-- Name: regelwiki_version regelwiki_version_url_regelwiki_url_fk; Type: FK CONSTRAINT; Schema: public; Owner: dsabot
--

ALTER TABLE ONLY public.regelwiki_version
    ADD CONSTRAINT regelwiki_version_url_regelwiki_url_fk FOREIGN KEY (url) REFERENCES public.regelwiki(url);


--
-- PostgreSQL database dump complete
--

\unrestrict ktPbX3yAdjcemoRaa77rzJx0cC2Sr20EhaRvWo6zCbNyrXk1EPt4nt1blJvHYN8

