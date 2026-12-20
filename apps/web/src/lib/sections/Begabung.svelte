<script lang="ts">
import { begabung } from "../commands.ts";
import Section from "../Section.svelte";

let incompetent = $state(false);
let die = $state(1);
</script>

<Section title="Begabung und Unfähig" command={begabung(incompetent, die)}>
  <div class="input-group">
    <select aria-label="Auswahl Begabung oder Unfähig" bind:value={incompetent}>
      <option value={false}>Begabung</option>
      <option value={true}>Unfähig</option>
    </select>
  </div>
  <div class="input-group">Welcher Würfel soll neu geworfen werden?</div>
  {#each [1, 2, 3] as value}
    <div class="input-group">
      <span>
        <input type="radio" id="begabung-{value}" {value} disabled={incompetent} bind:group={die} />
        <label for="begabung-{value}">Würfel {value} neu würfeln</label>
      </span>
    </div>
  {/each}
</Section>
