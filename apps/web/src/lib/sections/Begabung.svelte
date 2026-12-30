<script lang="ts">
import Choices from "../Choices.svelte";
import { begabung } from "../commands.ts";
import Section from "../Section.svelte";

let incompetent = $state(false);
let die = $state(1);
</script>

<Section title="Begabung und Unfähig" command={begabung(incompetent, die)}>
  <Choices label="Art" options={[[false, "Begabung"], [true, "Unfähig"]]} bind:value={incompetent} />
  <Choices
    label="Welcher Würfel soll neu geworfen werden?"
    options={[[1, "Würfel 1"], [2, "Würfel 2"], [3, "Würfel 3"]]}
    disabled={incompetent}
    bind:value={die}
  />
</Section>
