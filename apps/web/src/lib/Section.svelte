<script lang="ts">
import type { Snippet } from "svelte";
import { type SlashCommand, slashText } from "./commands.ts";
import { target } from "./target.svelte.ts";

let { title, command, children }: { title: string; command: SlashCommand; children: Snippet } = $props();
const text = $derived(slashText(command));
let result = $state({ text: "", status: "" });
const status = $derived(result.text === text ? result.status : "");

const EXPIRED = "Bitte neu anmelden";
// The bot ignores a second command within two seconds.
const PAUSE_MS = 2500;

async function send() {
  if (target.sending) return;
  const sent = text;
  target.sending = true;
  result.status = "";
  const response = await fetch("/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ channelId: target.channelId, ...command }),
  }).catch(() => null);
  if (response?.ok) {
    result = { text: sent, status: "Gesendet" };
    setTimeout(() => {
      target.sending = false;
      result.status = "";
    }, PAUSE_MS);
  } else {
    result = { text: sent, status: response?.status === 401 ? EXPIRED : "Senden fehlgeschlagen" };
    target.sending = false;
  }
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
      <button type="button" aria-label="{title} senden" aria-disabled={target.sending} onclick={send}>Senden</button>
    {/if}
    <code>{text}</code>
  </div>
</section>
