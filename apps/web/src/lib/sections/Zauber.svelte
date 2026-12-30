<script lang="ts">
import CheckFields from "../CheckFields.svelte";
import { NEW_CHECK, zauber } from "../commands.ts";
import Section from "../Section.svelte";

let check = $state(NEW_CHECK);
</script>

<Section title="Zauber und Liturgien" command={zauber(check)}>
  <CheckFields bind:check />
</Section>
