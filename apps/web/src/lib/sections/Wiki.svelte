<script lang="ts">
import { wiki } from "../commands.ts";
import Field from "../Field.svelte";
import Section from "../Section.svelte";

let search = $state("");
</script>

<Section title="Wiki" command={wiki(search)}>
  <Field label="Suchbegriff" type="text" required bind:value={search} />
</Section>
