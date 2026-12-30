<script lang="ts">
import Checkbox from "../Checkbox.svelte";
import CheckFields from "../CheckFields.svelte";
import { NEW_CHECK, talentprobe } from "../commands.ts";
import Section from "../Section.svelte";

let check = $state(NEW_CHECK);
let force = $state(false);
</script>

<Section title="Talentprobe" command={talentprobe(check, force)}>
  <CheckFields bind:check />
  <Checkbox
    label="Routineprobe unterdrücken"
    tooltip="Erzwingt eine ausgewürfelte Probe, auch wenn Routine möglich wäre"
    bind:checked={force}
  />
</Section>
