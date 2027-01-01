<script lang="ts">
import { onMount } from "svelte";
import NoteForm from "./NoteForm.svelte";
import { type Drafts, isSame, NEW, type NoteValues, noteLabel, unsavedDrafts, type WebNote } from "./notes.ts";

const EMPTY: NoteValues = { name: "", value: 0, access: "group" };

let { server, userId }: { server: { id: string; name: string }; userId: string } = $props();
let notes: WebNote[] | null = $state(null);
let drafts: Drafts = $state({});
/** The drafts from before the last load, until they are restored or discarded. */
let unsaved: Drafts = $state({});
const unsavedNames = $derived([
  ...(notes ?? []).filter(({ id }) => unsaved[id]).map(noteLabel),
  ...(unsaved[NEW] ? [`${unsaved[NEW].name} (neu)`] : []),
]);
let status = $state("");
let isLoggedOut = $state(false);
let busy = $state(false);
let reload: HTMLButtonElement | undefined = $state();

function stored(): Drafts {
  return JSON.parse(localStorage.getItem(`notes ${userId} ${server.id}`) ?? "{}");
}

function store(all: Drafts) {
  localStorage.setItem(`notes ${userId} ${server.id}`, JSON.stringify(all));
}

/** Leaves the drafts of other notes alone, which can come from another tab. */
function setDraft(id: string | number, draft: Partial<NoteValues> | undefined) {
  if (draft) drafts[id] = draft;
  else delete drafts[id];
  store({ ...stored(), [id]: { ...unsaved[id], ...draft } });
}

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
  unsaved = unsavedDrafts(stored(), loaded);
  store(unsaved);
  drafts = {};
  notes = loaded;
  if (unsavedNames.length > 0) status = "Über der Liste stehen nicht gespeicherte Änderungen";
}

function restore() {
  for (const [id, draft] of Object.entries(unsaved)) drafts[id] = { ...draft, ...drafts[id] };
  unsaved = {};
  status = "Wiederhergestellt, aber noch nicht gespeichert";
  reload?.focus();
}

function discard() {
  const ids = Object.keys(unsaved);
  unsaved = {};
  for (const id of ids) setDraft(id, drafts[id]);
  status = "Verworfen";
  reload?.focus();
}

function edit(note: WebNote, changes: Partial<NoteValues>) {
  const draft = { ...drafts[note.id], ...changes };
  setDraft(note.id, isSame({ ...note, ...draft }, note) ? undefined : draft);
}

function editNew(changes: Partial<NoteValues>) {
  setDraft(NEW, { ...drafts[NEW], ...changes });
}

async function add() {
  const values = { ...EMPTY, ...drafts[NEW] };
  const response = await request("POST", values);
  if (!response) return;
  const added: WebNote = await response.json();
  notes = sorted([...(notes ?? []), added]);
  if (isSame({ ...EMPTY, ...drafts[NEW] }, values)) setDraft(NEW, { access: values.access });
  status = `${noteLabel(added)} gespeichert`;
}

async function change(note: WebNote) {
  const { value, access } = { ...note, ...drafts[note.id] };
  const response = await request("PUT", { id: note.id, value, access, loaded: { value: note.value, access: note.access } });
  if (!response) return;
  Object.assign(note, await response.json());
  delete unsaved[note.id];
  edit(note, {});
  status = `${noteLabel(note)} gespeichert`;
}

async function remove(note: WebNote) {
  const { id, value, access } = note;
  if (busy || !confirm(`Notiz ${noteLabel(note)} mit dem Wert ${value} löschen?`)) return;
  if (!(await request("DELETE", { id, loaded: { value, access } }))) return;
  notes = notes?.filter((other) => other.id !== id) ?? null;
  delete unsaved[id];
  setDraft(id, undefined);
  status = `${noteLabel(note)} gelöscht`;
  reload?.focus();
}

function sorted(list: WebNote[]): WebNote[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
}

onMount(() => {
  load();
});
</script>

<h2>Notizen auf {server.name}</h2>
<div class="card notes">
  <p>
    Was du speicherst, gilt sofort und ohne Nachricht in Discord. Gruppennotizen können alle ändern, öffentliche nur ihr Besitzer und
    Admins; private können auch nur diese sehen.
  </p>
  {#if notes}
    {#if unsavedNames.length > 0}
      <div class="restore">
        <span>Nicht gespeichert: {unsavedNames.join(", ")}</span>
        <button type="button" onclick={restore}>Wiederherstellen</button>
        <button type="button" onclick={discard}>Verwerfen</button>
      </div>
    {/if}
    <div>
      <NoteForm values={{ ...EMPTY, ...drafts[NEW] }} edit={editNew} save={add}>
        <button type="submit" aria-disabled={busy}>Hinzufügen</button>
      </NoteForm>
      {#each notes as note (note.id)}
        <NoteForm
          {note}
          values={{ ...note, ...drafts[note.id] }}
          edit={(changes) => edit(note, changes)}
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
      {#if isLoggedOut}<a href="/login" target="_blank">{status}</a>{:else}{status}{/if}
    </span>
    <button type="button" bind:this={reload} aria-disabled={busy} onclick={load}>Neu laden</button>
  </div>
</div>
