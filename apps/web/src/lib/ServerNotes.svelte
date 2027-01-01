<script lang="ts">
import { onMount } from "svelte";
import NoteForm from "./NoteForm.svelte";
import { isSame, type NoteDraft, noteLabel, type WebNote } from "./notes.ts";

type Drafts = Record<string, NoteDraft>;
const NEW = "new";
const EMPTY: NoteDraft = { name: "", value: 0, access: "group" };

let { server, userId }: { server: { id: string; name: string }; userId: string } = $props();
let notes: WebNote[] | null = $state(null);
/** The unsaved changes in the form, and those from before the last load, by the id of their note. */
let drafts: Drafts = $state({});
let unsaved: Drafts = $state({});
const storageKey = $derived(`notes ${userId} ${server.id}`);
let status = $state("");
let isLoggedOut = $state(false);
let busy = $state(false);
let reload: HTMLButtonElement | undefined = $state();

/** The answer, or null after showing why there is none. */
async function request(method: string, body?: object): Promise<Response | null> {
  if (busy) return null;
  busy = true;
  status = "";
  const headers = { accept: "application/json", "content-type": "application/json" };
  const response = await fetch(`/notes/${server.id}`, { method, headers, body: body ? JSON.stringify(body) : null }).catch(
    () => null,
  );
  busy = false;
  isLoggedOut = response?.status === 401;
  if (response?.ok) return response;
  status =
    response && response.status < 500 ? (await response.json()).message : "Das hat nicht geklappt, bitte später noch einmal versuchen";
  return null;
}

async function load() {
  const response = await request("GET");
  if (!response) return;
  const loaded = sorted(await response.json());
  const isUnsaved = ([id, draft]: [string, NoteDraft]) => {
    if (id === NEW) return draft.name !== "";
    const note = loaded.find((note) => String(note.id) === id);
    return note?.mayChange && !isSame(draft, note);
  };
  unsaved = Object.fromEntries(Object.entries({ ...unsaved, ...drafts }).filter(isUnsaved));
  drafts = {};
  notes = loaded;
}

function restore() {
  drafts = { ...unsaved, ...drafts };
  discard();
}

function discard() {
  unsaved = {};
  reload?.focus();
}

/** Keeps what was typed while the draft was being saved. */
function forget(id: string | number, saved: NoteDraft) {
  if (isSame(drafts[id], saved)) delete drafts[id];
  delete unsaved[id];
}

async function add() {
  const draft = drafts[NEW] ?? EMPTY;
  const response = await request("POST", draft);
  if (!response) return;
  const added: WebNote = await response.json();
  notes = sorted([...(notes ?? []), added]);
  forget(NEW, draft);
  drafts[NEW] ??= { ...EMPTY, access: draft.access };
  status = `${noteLabel(added)} gespeichert`;
}

async function change(note: WebNote) {
  const draft = drafts[note.id] ?? note;
  const { value, access } = draft;
  const response = await request("PUT", { id: note.id, value, access, loaded: { value: note.value, access: note.access } });
  if (!response) return;
  Object.assign(note, await response.json());
  forget(note.id, draft);
  status = `${noteLabel(note)} gespeichert`;
}

async function remove(note: WebNote) {
  const { id, value, access } = note;
  if (busy || !confirm(`Notiz ${noteLabel(note)} mit dem Wert ${value} löschen?`)) return;
  if (!(await request("DELETE", { id, loaded: { value, access } }))) return;
  notes = notes?.filter((other) => other.id !== id) ?? null;
  delete drafts[id];
  delete unsaved[id];
  status = `${noteLabel(note)} gelöscht`;
  reload?.focus();
}

function sorted(list: WebNote[]): WebNote[] {
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

onMount(() => {
  unsaved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
  load();
});
$effect(() => localStorage.setItem(storageKey, JSON.stringify({ ...unsaved, ...drafts })));
</script>

<h2>Notizen auf {server.name}</h2>
<div class="card notes">
  <p>
    Änderungen gelten sofort und ohne Nachricht in Discord. Gruppennotizen können alle ändern, öffentliche nur ihr Besitzer und
    Admins; private können auch nur diese sehen.
  </p>
  {#if notes}
    <div>
      {#each notes as note (note.id)}
        <NoteForm {note} draft={drafts[note.id] ?? note} edit={(draft) => (drafts[note.id] = draft)} save={() => change(note)}>
          <button type="submit" aria-label="{noteLabel(note)} speichern" aria-disabled={busy}>Speichern</button>
          <button type="button" aria-label="{noteLabel(note)} löschen" aria-disabled={busy} onclick={() => remove(note)}>
            Löschen
          </button>
        </NoteForm>
      {:else}
        <p>Es gibt keine Notizen.</p>
      {/each}
      <NoteForm draft={drafts[NEW] ?? EMPTY} edit={(draft) => (drafts[NEW] = draft)} save={add}>
        <button type="submit" aria-disabled={busy}>Hinzufügen</button>
      </NoteForm>
    </div>
  {/if}
  <div class="output">
    {#if notes && Object.keys(unsaved).length > 0}
      <span role="status">Es gibt nicht gespeicherte Änderungen.</span>
      <button type="button" onclick={restore}>Wiederherstellen</button>
      <button type="button" onclick={discard}>Verwerfen</button>
    {/if}
    <span aria-live="polite">
      {#if isLoggedOut}<a href="/login" target="_blank">{status}</a>{:else}{status}{/if}
    </span>
    <button type="button" bind:this={reload} aria-disabled={busy} onclick={load}>Neu laden</button>
  </div>
</div>
