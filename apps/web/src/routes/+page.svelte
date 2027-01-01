<script lang="ts">
import "../app.css";
import ServerNotes from "../lib/ServerNotes.svelte";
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
const server = $derived(data.channels?.find(({ id }) => id === target.channelId)?.server);
$effect.pre(() => {
  const last = data.user && localStorage.getItem("channel");
  target.channelId = (data.channels?.find(({ id }) => id === last) ?? data.channels?.[0])?.id ?? "";
});

/** Unsaved notes can be private. */
function forgetDrafts() {
  for (const key of Object.keys(localStorage)) if (key.startsWith("notes ")) localStorage.removeItem(key);
}
</script>

<svelte:head>
  <title>Würfelhelfer DSA5 Discord Bot</title>
</svelte:head>

<header>
  <h1>Würfelhelfer</h1>
  <div class="account">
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
      <form method="POST" action="/logout" onsubmit={forgetDrafts}><button type="submit">Abmelden</button></form>
    {:else}
      <a href="/login">Mit Discord anmelden</a>
    {/if}
  </div>
</header>

<main>
  <h2>Proben</h2>
  <div class="cards wide">
    <Talentprobe />
    <Zauber />
    <EigenschaftUndKampf />
    <Sammelprobe />
  </div>

  <h2>Nach der Probe</h2>
  <div class="cards">
    <Schips />
    <Begabung />
    <Wiederholungsprobe />
  </div>

  <h2>Weiteres</h2>
  <div class="cards">
    <Trefferzone />
    <Notizen />
    <Wiki />
  </div>

  {#if data.user && server}
    {#key server.id}
      <ServerNotes {server} userId={data.user.id} />
    {/key}
  {/if}
</main>
