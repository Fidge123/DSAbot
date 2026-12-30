<script lang="ts">
import type { Check } from "./commands.ts";
import Field from "./Field.svelte";

let { check = $bindable() }: { check: Check } = $props();
</script>

<div class="input-group">
  <span>Eigenschaftswerte</span>
  <span class="attributes">
    {#each check.attributes as _, i}
      <input type="number" aria-label="Eigenschaftswert {i + 1}" required min="0" max="100" bind:value={check.attributes[i]} />
    {/each}
  </span>
</div>

<Field label="Fertigkeitswert" type="number" required min="0" max="100" bind:value={check.skill} />
<Field
  label="Modifikator"
  tooltip="Erschwernis = negativer Wert, Erleichterung = positiver Wert"
  type="number"
  min="-100"
  max="100"
  bind:value={check.modifier}
/>
<Field
  label="Modifikator FP"
  tooltip="Zusätzliche FP, wenn die Probe gelingt. Eine Fertigkeitsspezialisierung erhöht stattdessen den Fertigkeitswert um 2."
  type="number"
  min="-100"
  max="100"
  bind:value={check.fpModifier}
/>
<Field label="Kommentar" type="text" bind:value={check.comment} />
