<script lang="ts">
import { onMount, untrack } from "svelte";
import NoteForm from "./NoteForm.svelte";
import { type Drafts, isSame, NEW, type NoteValues, noteLabel, unsavedDrafts, type WebNote } from "./notes.ts";

const EMPTY: NoteValues = { name: "", value: 0, access: "group" };

let { server, userId }: { server: { id: string; name: string }; userId: string } = $props();
// A request can outlive the component, whose server is then the newly chosen one.
const storageKey = untrack(() => `notes ${userId} ${server.id}`);
let notes: WebNote[] | null = $state(null);
let drafts: Drafts = $state({});
/** The drafts from before the last load. */
let previous: Drafts = $state({});
const changed = $derived(unsavedDrafts(drafts, notes ?? []));
const restorable = $derived(unsavedDrafts(previous, notes ?? []));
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
  if (notes) previous = { ...restorable, ...changed };
  drafts = {};
  notes = loaded;
}

function restore() {
  const isReplacing = Object.keys(changed).length > 0;
  if (isReplacing && !confirm("Deine neuen Eingaben werden dabei gelöscht. Trotzdem wiederherstellen?")) return;
  drafts = restorable;
  previous = {};
  reload?.focus();
}

function edit(id: string | number, changes: Partial<NoteValues>) {
  drafts[id] = { ...drafts[id], ...changes };
}

async function add() {
  const values = { ...EMPTY, ...drafts[NEW] };
  const response = await request("POST", values);
  if (!response) return;
  const added: WebNote = await response.json();
  notes = sorted([...(notes ?? []), added]);
  if (isSame({ ...EMPTY, ...drafts[NEW] }, values)) drafts[NEW] = { access: values.access };
  previous = {};
  status = `${noteLabel(added)} gespeichert`;
}

async function change(note: WebNote) {
  const { value, access } = { ...note, ...drafts[note.id] };
  const response = await request("PUT", { id: note.id, value, access, loaded: { value: note.value, access: note.access } });
  if (!response) return;
  const saved = await response.json();
  // Keeps what was typed while saving, even if it is the old value.
  edit(note.id, { value: note.value, access: note.access, ...drafts[note.id] });
  Object.assign(note, saved);
  previous = {};
  status = `${noteLabel(note)} gespeichert`;
}

async function remove(note: WebNote) {
  const { id, value, access } = note;
  if (busy || !confirm(`Notiz ${noteLabel(note)} mit dem Wert ${value} löschen?`)) return;
  if (!(await request("DELETE", { id, loaded: { value, access } }))) return;
  notes = notes?.filter((other) => other.id !== id) ?? null;
  status = `${noteLabel(note)} gelöscht`;
  reload?.focus();
}

function sorted(list: WebNote[]): WebNote[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
}

onMount(() => {
  previous = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
  load();
  return () => localStorage.removeItem(storageKey);
});
$effect(() => {
  if (notes) localStorage.setItem(storageKey, JSON.stringify({ ...restorable, ...changed }));
});
</script>

<h2>Notizen auf {server.name}</h2>
<div class="card notes">
  <p>
    Was du speicherst, gilt sofort und ohne Nachricht in Discord. Gruppennotizen können alle ändern, öffentliche nur ihr Besitzer und
    Admins; private können auch nur diese sehen.
  </p>
  {#if notes}
    <div>
      <NoteForm values={{ ...EMPTY, ...drafts[NEW] }} edit={(changes) => edit(NEW, changes)} save={add}>
        <button type="submit" aria-disabled={busy}>Hinzufügen</button>
      </NoteForm>
      {#each notes as note (note.id)}
        <NoteForm
          {note}
          values={{ ...note, ...drafts[note.id] }}
          edit={(changes) => edit(note.id, changes)}
          save={() => change(note)}
        >
          <button type="submit" aria-label="{noteLabel(note)} speichern" aria-disabled={busy}>Speichern</button>
          <button type="button" aria-label="{noteLabel(note)} löschen" aria-disabled={busy} onclick={() => remove(note)}>
            Löschen
          </button>
        </NoteForm>
      {:else}
        <p>Es gibt keine Notizen.</p>
      {/each}
    </div>
  {/if}
  <div class="output">
    <span aria-live="polite">
      {#if Object.keys(restorable).length > 0}
        <button type="button" onclick={restore}>
          <svg viewBox="0 0 20 18" width="20" height="18" aria-hidden="true">
            <path d="M10 1 19 17H1Z" fill="#ffd43b" stroke="#ffd43b" stroke-width="2" stroke-linejoin="round" />
            <path d="M10 6v5m0 3v.1" stroke="#222" stroke-width="2" stroke-linecap="round" />
          </svg>
          Nicht gespeicherte Änderungen wiederherstellen
        </button>
      {/if}
    </span>
    <span aria-live="polite">
      {#if isLoggedOut}<a href="/login" target="_blank">{status}</a>{:else}{status}{/if}
    </span>
    <button type="button" bind:this={reload} aria-disabled={busy} onclick={load}>Neu laden</button>
  </div>
</div>
