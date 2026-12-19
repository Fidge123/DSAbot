<script lang="ts">
import type { Check } from "./commands.ts";
import Tooltip from "./Tooltip.svelte";

let { check = $bindable() }: { check: Check } = $props();
const id = $props.id();
</script>

<div class="input-group">
  <span>Eigenschaftswerte</span>
  <span>
    {#each check.attributes as _, i}
      <input type="number" aria-label="Eigenschaftswert {i + 1}" min="0" max="30" bind:value={check.attributes[i]} />
    {/each}
  </span>
</div>

<div class="input-group">
  <label for="{id}-fw">Fertigkeitswert</label>
  <input type="number" id="{id}-fw" min="0" max="20" bind:value={check.skill} />
</div>

<div class="input-group">
  <span>
    <label for="{id}-mod">Modifikator</label>
    <Tooltip text="Erschwernis = negativer Wert, Erleichterung = positiver Wert" />
  </span>
  <input type="number" id="{id}-mod" min="-10" max="10" bind:value={check.modifier} />
</div>

<div class="input-group">
  <label for="{id}-mod-fp">Modifikator FP</label>
  <input type="number" id="{id}-mod-fp" min="-10" max="10" bind:value={check.fpModifier} />
</div>

<div class="input-group">
  <span>
    <input type="checkbox" id="{id}-force" bind:checked={check.force} />
    <label for="{id}-force">Routineprobe unterdrücken</label>
    <Tooltip text="Erzwingt eine ausgewürfelte Probe, auch wenn Routine möglich wäre" />
  </span>
</div>

<div class="input-group">
  <label for="{id}-comment">Kommentar</label>
  <input type="text" id="{id}-comment" bind:value={check.comment} />
</div>
