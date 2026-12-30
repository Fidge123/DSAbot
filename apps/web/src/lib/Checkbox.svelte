<script lang="ts">
import Tooltip from "./Tooltip.svelte";

type Props = { label: string; tooltip?: string; disabled?: boolean; checked: boolean };
let { label, tooltip, disabled, checked = $bindable() }: Props = $props();
const id = $props.id();
</script>

<div class="input-group">
  <span>
    <input type="checkbox" {id} {disabled} bind:checked />
    <label for={id}>{label}</label>
    {#if tooltip}<Tooltip text={tooltip} />{/if}
  </span>
</div>
