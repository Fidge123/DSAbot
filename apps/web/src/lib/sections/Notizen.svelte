<script lang="ts">
import { type Note, notiz } from "../commands.ts";
import Section from "../Section.svelte";

let n: Note = $state({ name: "notiz_id", add: true, value: 0, remove: false, list: false });
</script>

<Section title="Notizen" command={notiz(n)}>
  <div class="input-group">
    <label for="notiz-name">Name</label>
    <input type="text" id="notiz-name" required disabled={n.list} bind:value={n.name} />
  </div>

  <div class="input-group">
    <select aria-label="Art der Änderung" disabled={n.remove || n.list} bind:value={n.add}>
      <option value={true}>Wertveränderung</option>
      <option value={false}>Neuer Wert</option>
    </select>
    <input
      type="number"
      aria-label="Wert"
      required
      min="-1000000"
      max="1000000"
      disabled={n.remove || n.list}
      bind:value={n.value}
    />
  </div>

  <div class="input-group">
    <span>
      <input type="checkbox" id="notiz-delete" disabled={n.list} bind:checked={n.remove} />
      <label for="notiz-delete">Löschen</label>
    </span>
  </div>

  <div class="input-group">
    <span>
      <input type="checkbox" id="notiz-list" disabled={n.remove} bind:checked={n.list} />
      <label for="notiz-list">Alle Notizen zeigen</label>
    </span>
  </div>
</Section>
