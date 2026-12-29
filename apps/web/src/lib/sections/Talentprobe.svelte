<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { NEW_CHECK, talentprobe } from "../commands.ts";
import Section from "../Section.svelte";
import Tooltip from "../Tooltip.svelte";

let check = $state(NEW_CHECK);
let force = $state(false);
</script>

<Section title="Talentprobe" command={talentprobe(check, force)}>
  <CheckFields bind:check />

  <div class="input-group">
    <span>
      <input type="checkbox" id="talentprobe-force" bind:checked={force} />
      <label for="talentprobe-force">Routineprobe unterdrücken</label>
      <Tooltip text="Erzwingt eine ausgewürfelte Probe, auch wenn Routine möglich wäre" />
    </span>
  </div>
</Section>
