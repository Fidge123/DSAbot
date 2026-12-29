<script lang="ts">
import Choices from "../Choices.svelte";
import { trefferzone } from "../commands.ts";
import Section from "../Section.svelte";

let size = $state("klein");
let humanoid = $state(true);
</script>

<Section title="Trefferzone" command={trefferzone(humanoid, size)}>
  <Choices label="Art" options={[[true, "Humanoid"], [false, "Kreatur"]]} bind:value={humanoid} />
  <Choices
    label="Größe"
    options={[["klein", "Klein"], ["mittel", "Mittel"], ["groß", "Groß"], ["riesig", "Riesig"]]}
    bind:value={size}
  />
</Section>
