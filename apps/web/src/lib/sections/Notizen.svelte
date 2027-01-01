<script lang="ts">
import Checkbox from "../Checkbox.svelte";
import { type Note, notiz } from "../commands.ts";
import Field from "../Field.svelte";
import Section from "../Section.svelte";
import Tooltip from "../Tooltip.svelte";

const id = $props.id();

let n: Note = $state({ name: "notiz_id", add: true, value: 0, access: "", remove: false, show: false });
</script>

<Section title="Notizen" command={notiz(n)}>
  <Field label="Name" type="text" required bind:value={n.name} />

  <div class="input-group">
    <select aria-label="Art der Änderung" disabled={n.remove || n.show} bind:value={n.add}>
      <option value={true}>Wertveränderung</option>
      <option value={false}>Neuer Wert</option>
    </select>
    <input
      type="number"
      aria-label="Wert"
      required
      min="-1000000"
      max="1000000"
      disabled={n.remove || n.show}
      bind:value={n.value}
    />
  </div>

  <div class="input-group">
    <span>
      <label for={id}>Art</label>
      <Tooltip
        text="Automatisch nimmt deine eigene Notiz mit diesem Namen, sonst die der Gruppe. Öffentliche Notizen können nur du und Admins ändern. Private gehen nur mit /notiz in Discord oder in der Notizliste, die nach der Anmeldung unten steht."
      />
    </span>
    <select {id} disabled={n.show} bind:value={n.access}>
      <option value="">Automatisch</option>
      <option value="Gruppe">Gruppe</option>
      <option value="Öffentlich">Öffentlich</option>
    </select>
  </div>

  <Checkbox label="Löschen" disabled={n.show} bind:checked={n.remove} />
  <Checkbox label="Notizen mit diesem Namen zeigen" disabled={n.remove} bind:checked={n.show} />
</Section>
