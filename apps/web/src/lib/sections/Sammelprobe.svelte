<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { NEW_CHECK, sammelprobe } from "../commands.ts";
import Field from "../Field.svelte";
import Section from "../Section.svelte";

let check = $state({ ...NEW_CHECK, tries: 7, time: 1, unit: "KR" });
</script>

<Section title="Sammelprobe" command={sammelprobe(check)}>
  <Field label="Versuche" type="number" required min="1" max="100" bind:value={check.tries} />

  <div class="input-group">
    <label for="sammelprobe-zeit">Zeit</label>
    <span>
      <input type="number" id="sammelprobe-zeit" required min="1" max="1000" bind:value={check.time} />
      <select aria-label="Zeiteinheit" bind:value={check.unit}>
        <option value="KR">Kampfrunde</option>
        <option value="s">Sekunden</option>
        <option value="min">Minuten</option>
        <option value="h">Stunden</option>
        <option value="Tage">Tage</option>
      </select>
    </span>
  </div>

  <CheckFields bind:check />
</Section>
