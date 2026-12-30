<script lang="ts">
import Checkbox from "../Checkbox.svelte";
import Choices from "../Choices.svelte";
import { type ValueCheck, valueCheck } from "../commands.ts";
import Field from "../Field.svelte";
import Section from "../Section.svelte";

let check: ValueCheck = $state({ command: "eigenschaft", value: 12, modifier: 0, shield: false, againstRanged: false, comment: "" });
</script>

<Section title="Eigenschaft und Kampf" command={valueCheck(check)}>
  <Choices
    label="Probe"
    options={[["eigenschaft", "Eigenschaft"], ["at", "Attacke"], ["fk", "Fernkampf"], ["pa", "Parade"], ["aw", "Ausweichen"]]}
    bind:value={check.command}
  />

  <Field label="Wert" type="number" required min="0" max="100" bind:value={check.value} />
  <Field
    label="Modifikator"
    tooltip="Erschwernis = negativer Wert, Erleichterung = positiver Wert"
    type="number"
    min="-100"
    max="100"
    bind:value={check.modifier}
  />
  {#if check.command === "pa"}
    <Checkbox label="Mit Schild" bind:checked={check.shield} />
  {/if}
  {#if check.command === "pa" || check.command === "aw"}
    <Checkbox label="Gegen Fernkampf" bind:checked={check.againstRanged} />
  {/if}
  <Field label="Kommentar" type="text" bind:value={check.comment} />
</Section>
