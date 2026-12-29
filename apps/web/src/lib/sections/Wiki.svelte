<script lang="ts">
import { wiki } from "../commands.ts";
import Section from "../Section.svelte";

let search = $state("");
</script>

<Section title="Wiki" command={wiki(search)}>
  <div class="input-group">
    <label for="wiki-search">Suchbegriff</label>
    <input type="text" id="wiki-search" required bind:value={search} />
  </div>
</Section>
