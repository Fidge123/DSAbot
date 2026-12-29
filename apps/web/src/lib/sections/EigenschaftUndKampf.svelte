<script lang="ts">
import { type ValueCheck, valueCheck } from "../commands.ts";
import Section from "../Section.svelte";
import Tooltip from "../Tooltip.svelte";

let check: ValueCheck = $state({ command: "eigenschaft", value: 12, modifier: 0, comment: "" });
</script>

<Section title="Eigenschaft und Kampf" command={valueCheck(check)}>
  <div class="input-group">
    <label for="wert-command">Probe</label>
    <select id="wert-command" bind:value={check.command}>
      <option value="eigenschaft">Eigenschaft</option>
      <option value="at">Attacke</option>
      <option value="fk">Fernkampf</option>
      <option value="pa">Parade</option>
      <option value="aw">Ausweichen</option>
    </select>
  </div>

  <div class="input-group">
    <label for="wert-value">Wert</label>
    <input type="number" id="wert-value" required min="0" max="100" bind:value={check.value} />
  </div>

  <div class="input-group">
    <span>
      <label for="wert-mod">Modifikator</label>
      <Tooltip text="Erschwernis = negativer Wert, Erleichterung = positiver Wert" />
    </span>
    <input type="number" id="wert-mod" min="-100" max="100" bind:value={check.modifier} />
  </div>

  <div class="input-group">
    <label for="wert-comment">Kommentar</label>
    <input type="text" id="wert-comment" bind:value={check.comment} />
  </div>
</Section>
