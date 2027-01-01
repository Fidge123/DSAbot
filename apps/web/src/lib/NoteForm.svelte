<script lang="ts">
import type { NoteAccess } from "@dsabot/db";
import type { Snippet } from "svelte";
import { ACCESS_LABELS, type NoteDraft, noteLabel, type WebNote } from "./notes.ts";

type Props = {
  note?: WebNote;
  draft: NoteDraft;
  edit: (draft: NoteDraft) => void;
  save: () => void;
  children: Snippet;
};
let { note, draft, edit, save, children }: Props = $props();
const label = $derived(note ? noteLabel(note) : "neuer Notiz");
const choices: NoteAccess[] = $derived(note ? ["public", "private"] : ["group", "public", "private"]);

function submit(event: SubmitEvent) {
  event.preventDefault();
  save();
}
</script>

<form class="note" onsubmit={submit}>
  {#if note}
    <span class="name">
      {note.name}
      {#if note.ownerName}<small>von {note.ownerName}</small>{/if}
    </span>
  {:else}
    <input
      type="text"
      aria-label="Name der neuen Notiz"
      placeholder="Neue Notiz"
      required
      maxlength="100"
      bind:value={() => draft.name, (name) => edit({ ...draft, name })}
    />
  {/if}
  {#if note?.mayChange === false}
    <span>{note.value}</span>
    <span>{ACCESS_LABELS[note.access]}</span>
  {:else}
    <input
      type="number"
      aria-label="Wert von {label}"
      required
      min="-1000000"
      max="1000000"
      bind:value={() => draft.value, (value) => edit({ ...draft, value })}
    />
    {#if note?.access === "group"}
      <span>{ACCESS_LABELS.group}</span>
    {:else}
      <select aria-label="Art von {label}" bind:value={() => draft.access, (access) => edit({ ...draft, access })}>
        {#each choices as choice (choice)}
          <option value={choice}>{ACCESS_LABELS[choice]}</option>
        {/each}
      </select>
    {/if}
    <span class="actions">{@render children()}</span>
  {/if}
</form>
