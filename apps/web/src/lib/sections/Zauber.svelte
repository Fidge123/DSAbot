<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { type Check, zauber } from "../commands.ts";
import Section from "../Section.svelte";

let check: Check = $state({ attributes: [12, 12, 12], skill: 0, modifier: 0, fpModifier: 0, comment: "" });
</script>

<Section title="Zauber und Liturgien" command={zauber(check)}>
  <CheckFields bind:check />
</Section>
