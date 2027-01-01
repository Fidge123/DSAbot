<script lang="ts">
import type { NoteAccess } from "@dsabot/db";
import type { Snippet } from "svelte";
import { ACCESS_LABELS, isSame, type NoteValues, noteLabel, type WebNote } from "./notes.ts";

type Props = {
  note?: WebNote;
  values: NoteValues;
  edit: (changes: Partial<NoteValues>) => void;
  save: () => void;
  children: Snippet;
};
let { note, values, edit, save, children }: Props = $props();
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
      {#if !isSame(values, note)}
        <small class="unsaved">nicht gespeichert, bisher {note.value}, {ACCESS_LABELS[note.access]}</small>
      {/if}
    </span>
  {:else}
    <input
      type="text"
      aria-label="Name der neuen Notiz"
      placeholder="Neue Notiz"
      required
      maxlength="100"
      bind:value={() => values.name, (name) => edit({ name })}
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
      bind:value={() => values.value, (value) => edit({ value })}
      onwheel={(event) => event.currentTarget.blur()}
    />
    {#if note?.access === "group"}
      <span>{ACCESS_LABELS.group}</span>
    {:else}
      <select aria-label="Art von {label}" bind:value={() => values.access, (access) => edit({ access })}>
        {#each choices as choice (choice)}
          <option value={choice}>{ACCESS_LABELS[choice]}</option>
        {/each}
      </select>
    {/if}
    <span class="actions">{@render children()}</span>
  {/if}
</form>
