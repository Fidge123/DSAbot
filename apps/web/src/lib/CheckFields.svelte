<script lang="ts">
import type { Check } from "./commands.ts";
import Tooltip from "./Tooltip.svelte";

let { check = $bindable() }: { check: Check } = $props();
const id = $props.id();
</script>

<div class="input-group">
  <span>Eigenschaftswerte</span>
  <span class="attributes">
    {#each check.attributes as _, i}
      <input type="number" aria-label="Eigenschaftswert {i + 1}" required min="0" max="100" bind:value={check.attributes[i]} />
    {/each}
  </span>
</div>

<div class="input-group">
  <label for="{id}-fw">Fertigkeitswert</label>
  <input type="number" id="{id}-fw" required min="0" max="100" bind:value={check.skill} />
</div>

<div class="input-group">
  <span>
    <label for="{id}-mod">Modifikator</label>
    <Tooltip text="Erschwernis = negativer Wert, Erleichterung = positiver Wert" />
  </span>
  <input type="number" id="{id}-mod" min="-100" max="100" bind:value={check.modifier} />
</div>

<div class="input-group">
  <span>
    <label for="{id}-mod-fp">Modifikator FP</label>
    <Tooltip text="Zusätzliche FP, wenn die Probe gelingt. Eine Fertigkeitsspezialisierung erhöht stattdessen den Fertigkeitswert um 2." />
  </span>
  <input type="number" id="{id}-mod-fp" min="-100" max="100" bind:value={check.fpModifier} />
</div>

<div class="input-group">
  <label for="{id}-comment">Kommentar</label>
  <input type="text" id="{id}-comment" bind:value={check.comment} />
</div>
