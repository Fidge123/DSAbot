<script lang="ts">
import "../app.css";
import Begabung from "../lib/sections/Begabung.svelte";
import Notizen from "../lib/sections/Notizen.svelte";
import Sammelprobe from "../lib/sections/Sammelprobe.svelte";
import Schips from "../lib/sections/Schips.svelte";
import Talentprobe from "../lib/sections/Talentprobe.svelte";
import Trefferzone from "../lib/sections/Trefferzone.svelte";
import Wiederholungsprobe from "../lib/sections/Wiederholungsprobe.svelte";
import Wiki from "../lib/sections/Wiki.svelte";
</script>

<svelte:head>
  <title>Würfelhelfer DSA5 Discord Bot</title>
</svelte:head>

<h1>Würfelhelfer</h1>

<main class="content">
  <Talentprobe />
  <Sammelprobe />
  <Schips />
  <Trefferzone />
  <Begabung />
  <Notizen />
  <Wiederholungsprobe />
  <Wiki />
</main>
