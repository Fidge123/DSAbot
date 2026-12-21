<script lang="ts">
import type { Snippet } from "svelte";
import { target } from "./target.svelte.ts";

let { title, command, children }: { title: string; command: string; children: Snippet } = $props();
let status = $state("");

async function send() {
  status = "…";
  const response = await fetch("/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ channelId: target.channelId, content: command }),
  });
  status = response.ok ? "Gesendet" : "Fehler";
}
</script>

<section class="group">
  <div>
    <h2>{title}</h2>
    {@render children()}
  </div>
  <div class="input-group output">
    {#if target.channelId}
      <span>{status}</span>
      <button type="button" onclick={send}>Senden</button>
    {/if}
    <code>{command}</code>
  </div>
</section>
