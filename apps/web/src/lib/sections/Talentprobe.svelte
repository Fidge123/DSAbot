<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { type Check, talentprobe } from "../commands.ts";
import Section from "../Section.svelte";

let check: Check = $state({ force: false, attributes: [10, 10, 10], skill: 0, modifier: 0, fpModifier: 0, comment: "" });
</script>

<Section title="Talentprobe" command={talentprobe(check)}>
  <CheckFields bind:check />
</Section>
