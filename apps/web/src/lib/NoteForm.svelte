<script lang="ts">
import type { NoteAccess } from "@dsabot/db";
import type { Snippet } from "svelte";
import { ACCESS_LABELS, type NoteDraft, type WebNote } from "./notes.ts";

type Props = { note?: WebNote; save: (draft: NoteDraft) => Promise<boolean>; children: Snippet };
let { note, save, children }: Props = $props();
let name = $derived(note?.name ?? "");
let value = $derived(note?.value ?? 0);
let access = $derived(note?.access ?? "group");
const label = $derived(name || "neuer Notiz");
const choices: NoteAccess[] = $derived(note ? ["public", "private"] : ["group", "public", "private"]);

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
    <span class="name">
      {name}
      {#if note.ownerName}<small>von {note.ownerName}</small>{/if}
    </span>
  {:else}
    <input type="text" aria-label="Name der neuen Notiz" placeholder="Neue Notiz" required maxlength="100" bind:value={name} />
  {/if}
  {#if note?.mayChange === false}
    <span>{value}</span>
    <span>{ACCESS_LABELS[access]}</span>
  {:else}
    <input type="number" aria-label="Wert von {label}" required min="-1000000" max="1000000" bind:value />
    {#if note?.owner === null}
      <span>{ACCESS_LABELS.group}</span>
    {:else}
      <select aria-label="Art von {label}" bind:value={access}>
        {#each choices as choice (choice)}
          <option value={choice}>{ACCESS_LABELS[choice]}</option>
        {/each}
      </select>
    {/if}
    <span class="actions">{@render children()}</span>
  {/if}
</form>
