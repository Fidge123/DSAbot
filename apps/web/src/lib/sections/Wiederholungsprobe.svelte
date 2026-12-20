<script lang="ts">
import { repeat } from "../commands.ts";
import Section from "../Section.svelte";
import Tooltip from "../Tooltip.svelte";

let retry = $state(true);
</script>

<Section title="Wiederholungsprobe" command={repeat(retry)}>
  <div class="input-group">Wiederhole die letzte Talent- oder Sammelprobe.</div>
  <div class="input-group">
    <span>
      <input type="checkbox" id="repeat-retry" bind:checked={retry} />
      <label for="repeat-retry">Automatisch erschwert um 1</label>
      <Tooltip text="Wiederholungsproben sind normalerweise erschwert um 1." />
    </span>
  </div>
</Section>
