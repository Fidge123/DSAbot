<script lang="ts">
import { schips } from "../commands.ts";
import Section from "../Section.svelte";

let reroll = $state([false, false, false]);
</script>

<Section title="Schips" command={schips(reroll)}>
  <fieldset class="choices">
    <legend>Welche Würfel sollen neu geworfen werden?</legend>
    {#each reroll as _, i}
      <label><input type="checkbox" bind:checked={reroll[i]} />Würfel {i + 1}</label>
    {/each}
  </fieldset>
</Section>
