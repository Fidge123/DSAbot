<script lang="ts">
import "../app.css";
import Begabung from "../lib/sections/Begabung.svelte";
import EigenschaftUndKampf from "../lib/sections/EigenschaftUndKampf.svelte";
import Notizen from "../lib/sections/Notizen.svelte";
import Sammelprobe from "../lib/sections/Sammelprobe.svelte";
import Schips from "../lib/sections/Schips.svelte";
import Talentprobe from "../lib/sections/Talentprobe.svelte";
import Trefferzone from "../lib/sections/Trefferzone.svelte";
import Wiederholungsprobe from "../lib/sections/Wiederholungsprobe.svelte";
import Wiki from "../lib/sections/Wiki.svelte";
import Zauber from "../lib/sections/Zauber.svelte";
import { target } from "../lib/target.svelte.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
$effect.pre(() => {
  const last = data.user && localStorage.getItem("channel");
  target.channelId = (data.channels?.find(({ id }) => id === last) ?? data.channels?.[0])?.id ?? "";
});
</script>

<svelte:head>
  <title>Würfelhelfer DSA5 Discord Bot</title>
</svelte:head>

<header class="account">
  {#if data.user}
    <img src={data.user.avatar} alt="" width="32" height="32" />
    <span>{data.user.name}</span>
    {#if data.channels?.length}
      <select
        bind:value={target.channelId}
        onchange={(event) => localStorage.setItem("channel", event.currentTarget.value)}
        aria-label="Kanal"
      >
        {#each data.channels as channel (channel.id)}
          <option value={channel.id}>{channel.label}</option>
        {/each}
      </select>
    {:else}
      <span>{data.channels ? "Kein Kanal, in dem der Bot zuhört" : "Kanäle konnten nicht geladen werden, bitte später neu laden"}</span>
    {/if}
    <form method="POST" action="/logout"><button type="submit">Abmelden</button></form>
  {:else}
    <a href="/login">Mit Discord anmelden</a>
  {/if}
</header>

<h1>Würfelhelfer</h1>

<main class="content">
  <Talentprobe />
  <Zauber />
  <EigenschaftUndKampf />
  <Sammelprobe />
  <Schips />
  <Trefferzone />
  <Begabung />
  <Notizen />
  <Wiederholungsprobe />
  <Wiki />
</main>
