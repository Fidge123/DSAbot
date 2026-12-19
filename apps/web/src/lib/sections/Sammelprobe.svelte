<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { type Cumulative, sammelprobe } from "../commands.ts";
import Section from "../Section.svelte";

let check: Cumulative = $state({
  tries: 7,
  time: 1,
  unit: "KR",
  force: false,
  attributes: [10, 10, 10],
  skill: 0,
  modifier: 0,
  fpModifier: 0,
  comment: "",
});
</script>

<Section title="Sammelprobe" command={sammelprobe(check)}>
  <div class="input-group">
    <label for="sammelprobe-versuche">Versuche</label>
    <input type="number" id="sammelprobe-versuche" min="0" max="100" bind:value={check.tries} />
  </div>

  <div class="input-group">
    <label for="sammelprobe-zeit">Zeit</label>
    <span>
      <input type="number" id="sammelprobe-zeit" min="0" max="100" bind:value={check.time} />
      <select aria-label="Zeiteinheit" bind:value={check.unit}>
        <option value="KR">Kampfrunde</option>
        <option value="s">Sekunden</option>
        <option value="min">Minuten</option>
        <option value="h">Stunden</option>
        <option value=" Tage">Tage</option>
      </select>
    </span>
  </div>

  <CheckFields bind:check />
</Section>
