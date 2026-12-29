<script lang="ts">
import { trefferzone } from "../commands.ts";
import Section from "../Section.svelte";

const sizes = { klein: "Klein", mittel: "Mittel", groß: "Groß", riesig: "Riesig" };
let size = $state("klein");
let humanoid = $state(true);
</script>

<Section title="Trefferzone" command={trefferzone(humanoid, size)}>
  <div class="input-group">Welche Größenkategorie?</div>
  {#each Object.entries(sizes) as [value, label]}
    <div class="input-group">
      <span>
        <input type="radio" id="hit-zone-{value}" {value} bind:group={size} />
        <label for="hit-zone-{value}">{label}</label>
      </span>
    </div>
  {/each}
  <div class="input-group">
    <span>
      <input type="checkbox" id="hit-zone-humanoid" bind:checked={humanoid} />
      <label for="hit-zone-humanoid">Ist Humanoid?</label>
    </span>
  </div>
</Section>
