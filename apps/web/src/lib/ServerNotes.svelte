<script lang="ts">
import { onMount } from "svelte";
import NoteForm from "./NoteForm.svelte";
import type { NoteDraft, WebNote } from "./notes.ts";

let { server }: { server: { id: string; name: string } } = $props();
let notes: WebNote[] | null = $state(null);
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
  if (response) notes = sorted(await response.json());
}

async function add(draft: NoteDraft): Promise<boolean> {
  const response = await request("POST", draft);
  if (!response) return false;
  const added: WebNote = await response.json();
  notes = sorted([...(notes ?? []), added]);
  status = `${added.name} gespeichert`;
  return true;
}

async function change(note: WebNote, { value, access }: NoteDraft): Promise<boolean> {
  const { name, owner } = note;
  const loaded = { value: note.value, access: note.access };
  const response = await request("PUT", { name, owner, value, access, loaded });
  if (!response) return false;
  Object.assign(note, await response.json());
  status = `${name} gespeichert`;
  return true;
}

async function remove(note: WebNote) {
  const { name, owner } = note;
  if (busy || !confirm(`Notiz ${name} löschen?`)) return;
  if (!(await request("DELETE", { name, owner }))) return;
  notes = notes?.filter((other) => other.name !== name || other.owner !== owner) ?? null;
  status = `${name} gelöscht`;
  reload?.focus();
}

function sorted(list: WebNote[]): WebNote[] {
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

onMount(load);
</script>

<h2>Notizen auf {server.name}</h2>
<div class="card notes">
  <p>
    Änderungen gelten sofort und ohne Nachricht in Discord. Gruppennotizen können alle ändern, öffentliche nur ihr Besitzer und
    Admins; private können auch nur diese sehen.
  </p>
  {#if notes}
    <div>
      {#each notes as note (`${note.name}@${note.owner}`)}
        <NoteForm {note} save={(draft) => change(note, draft)}>
          <button type="submit" aria-label="{note.name} speichern" aria-disabled={busy}>Speichern</button>
          <button type="button" aria-label="{note.name} löschen" aria-disabled={busy} onclick={() => remove(note)}>
            Löschen
          </button>
        </NoteForm>
      {:else}
        <p>Es gibt keine Notizen.</p>
      {/each}
      <NoteForm save={add}>
        <button type="submit" aria-disabled={busy}>Hinzufügen</button>
      </NoteForm>
    </div>
  {/if}
  <div class="output">
    <span aria-live="polite">
      {#if isLoggedOut}<a href="/login" target="_blank">{status}</a>{:else}{status}{/if}
    </span>
    <button type="button" bind:this={reload} aria-disabled={busy} onclick={load}>Neu laden</button>
  </div>
</div>
