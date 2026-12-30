<script lang="ts">
import Checkbox from "../Checkbox.svelte";
import { type Note, notiz } from "../commands.ts";
import Field from "../Field.svelte";
import Section from "../Section.svelte";

let n: Note = $state({ name: "notiz_id", add: true, value: 0, remove: false, list: false });
</script>

<Section title="Notizen" command={notiz(n)}>
  <Field label="Name" type="text" required disabled={n.list} bind:value={n.name} />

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

  <Checkbox label="Löschen" disabled={n.list} bind:checked={n.remove} />
  <Checkbox label="Alle Notizen zeigen" disabled={n.remove} bind:checked={n.list} />
</Section>
