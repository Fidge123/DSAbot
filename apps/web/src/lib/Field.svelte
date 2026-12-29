<script lang="ts" generics="T">
import type { HTMLInputAttributes } from "svelte/elements";
import Tooltip from "./Tooltip.svelte";

type Props = Omit<HTMLInputAttributes, "value"> & { label: string; tooltip?: string; value: T };
let { label, tooltip, value = $bindable(), ...input }: Props = $props();
const id = $props.id();
</script>

<div class="input-group">
  <span>
    <label for={id}>{label}</label>
    {#if tooltip}<Tooltip text={tooltip} />{/if}
  </span>
  <input {id} {...input} bind:value />
</div>
