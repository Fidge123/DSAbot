<script lang="ts">
import Checkbox from "../Checkbox.svelte";
import { repeat } from "../commands.ts";
import Section from "../Section.svelte";

let retry = $state(true);
</script>

<Section title="Wiederholungsprobe" command={repeat(retry)}>
  <div class="input-group">Wiederhole deine letzte Probe.</div>
  <Checkbox
    label="Automatisch erschwert um 1"
    tooltip="Wiederholungsproben sind normalerweise erschwert um 1."
    bind:checked={retry}
  />
</Section>
