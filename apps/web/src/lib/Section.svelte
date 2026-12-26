<script lang="ts">
import type { Snippet } from "svelte";
import { target } from "./target.svelte.ts";

let { title, command, children }: { title: string; command: string; children: Snippet } = $props();
let status = $state("");

const EXPIRED = "Bitte neu anmelden";
// The bot ignores a second command within two seconds.
const PAUSE_MS = 2500;

$effect(() => {
  void command;
  status = "";
});

async function send() {
  const sent = command;
  target.sending = true;
  status = "";
  const response = await fetch("/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ channelId: target.channelId, content: sent }),
  }).catch(() => null);
  setTimeout(() => (target.sending = false), response?.ok ? PAUSE_MS : 0);
  if (sent !== command) return;
  if (response?.ok) status = "Gesendet";
  else status = response?.status === 401 ? EXPIRED : "Senden fehlgeschlagen";
}
</script>

<section class="group">
  <div>
    <h2>{title}</h2>
    {@render children()}
  </div>
  <div class="input-group output">
    {#if target.channelId}
      <span aria-live="polite">
        {#if status === EXPIRED}<a href="/login" target="_blank">{status}</a>{:else}{status}{/if}
      </span>
      <button type="button" aria-label="{title} senden" disabled={target.sending} onclick={send}>Senden</button>
    {/if}
    <code>{command}</code>
  </div>
</section>
