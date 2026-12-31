<script lang="ts">
import type { Snippet } from "svelte";
import { ACCESS_LABELS, type WebNote } from "./notes.ts";

type Props = {
  note?: WebNote;
  save: (note: Pick<WebNote, "name" | "value" | "access">) => Promise<boolean>;
  children: Snippet;
};
let { note, save, children }: Props = $props();
let name = $derived(note?.name ?? "");
let value = $derived(note?.value ?? 0);
let access = $derived(note?.access ?? "group");
const readonly = $derived(note?.mayChange === false);

async function submit(event: SubmitEvent) {
  event.preventDefault();
  if ((await save({ name, value, access })) && !note) {
    name = "";
    value = 0;
  }
}
</script>

<form class="note" onsubmit={submit}>
  {#if note}
    <span class="name">{name}</span>
  {:else}
    <input type="text" aria-label="Name der neuen Notiz" placeholder="Neue Notiz" required maxlength="100" bind:value={name} />
  {/if}
  <input
    type="number"
    aria-label="Wert von {name || 'neuer Notiz'}"
    required
    min="-1000000"
    max="1000000"
    disabled={readonly}
    bind:value
  />
  <select aria-label="Art von {name || 'neuer Notiz'}" disabled={readonly} bind:value={access}>
    {#each Object.entries(ACCESS_LABELS) as [key, label] (key)}
      <option value={key}>{label}</option>
    {/each}
  </select>
  {#if !readonly}
    <span class="actions">{@render children()}</span>
  {/if}
</form>
