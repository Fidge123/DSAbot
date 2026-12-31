<script lang="ts">
import { onMount } from "svelte";
import NoteForm from "./NoteForm.svelte";
import type { WebNote } from "./notes.ts";

let { server }: { server: { id: string; name: string } } = $props();
let notes: WebNote[] | null = $state(null);
let status = $state("");
let busy = $state(false);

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
  if (response?.ok) return response;
  status =
    response && response.status < 500 ? (await response.json()).message : "Das hat nicht geklappt, bitte später noch einmal versuchen";
  return null;
}

async function load() {
  const response = await request("GET");
  if (response) notes = sorted(await response.json());
}

async function save(method: "POST" | "PUT", note: Pick<WebNote, "name" | "value" | "access">): Promise<boolean> {
  const response = await request(method, note);
  if (!response) return false;
  const saved: WebNote = await response.json();
  const index = notes?.findIndex(({ name }) => name === saved.name) ?? -1;
  if (notes && index >= 0) notes[index] = saved;
  else notes = sorted([...(notes ?? []), saved]);
  status = `${saved.name} gespeichert`;
  return true;
}

async function remove(name: string) {
  if (!confirm(`Notiz ${name} löschen?`)) return;
  if (!(await request("DELETE", { name }))) return;
  notes = notes?.filter((note) => note.name !== name) ?? null;
  status = `${name} gelöscht`;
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
    Admins; private sehen auch nur diese.
  </p>
  {#if notes}
    <div>
      {#each notes as note (note.name)}
        <NoteForm {note} save={(changed) => save("PUT", changed)}>
          <button type="submit" aria-label="{note.name} speichern" aria-disabled={busy}>Speichern</button>
          <button type="button" aria-label="{note.name} löschen" aria-disabled={busy} onclick={() => remove(note.name)}>
            Löschen
          </button>
        </NoteForm>
      {:else}
        <p>Es gibt keine Notizen.</p>
      {/each}
      <NoteForm save={(added) => save("POST", added)}>
        <button type="submit" aria-disabled={busy}>Hinzufügen</button>
      </NoteForm>
    </div>
  {/if}
  <div class="output">
    <span aria-live="polite">{status}</span>
    <button type="button" aria-disabled={busy} onclick={load}>Neu laden</button>
  </div>
</div>
