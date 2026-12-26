<script lang="ts">
import type { Snippet } from "svelte";
import { target } from "./target.svelte.ts";

let { title, command, children }: { title: string; command: string; children: Snippet } = $props();
let sending = $state(false);
let status = $state("");

$effect(() => {
  void command;
  status = "";
});

async function send() {
  sending = true;
  status = "";
  try {
    const response = await fetch("/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ channelId: target.channelId, content: command }),
    });
    if (response.ok) status = "Gesendet";
    else status = response.status === 401 ? "Bitte neu anmelden" : "Fehler";
  } catch {
    status = "Fehler";
  }
  sending = false;
}
</script>

<section class="group">
  <div>
    <h2>{title}</h2>
    {@render children()}
  </div>
  <div class="input-group output">
    {#if target.channelId}
      <span aria-live="polite">{status}</span>
      <button type="button" aria-label="{title} senden" disabled={sending} onclick={send}>Senden</button>
    {/if}
    <code>{command}</code>
  </div>
</section>
