<script lang="ts">
import { schips } from "../commands.ts";
import Section from "../Section.svelte";

let reroll = $state([false, false, false]);
</script>

<Section title="Schips" command={schips(reroll)}>
  <div class="input-group">Welche Würfel sollen neu geworfen werden?</div>
  {#each reroll as _, i}
    <div class="input-group">
      <span>
        <input type="checkbox" id="schip-{i}" bind:checked={reroll[i]} />
        <label for="schip-{i}">Würfel {i + 1} neu würfeln</label>
      </span>
    </div>
  {/each}
</Section>
