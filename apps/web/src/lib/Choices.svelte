<script lang="ts" generics="T">
type Props = { label: string; options: [T, string][]; value: T; disabled?: boolean };
let { label, options, value = $bindable(), disabled = false }: Props = $props();
const name = $props.id();
</script>

<fieldset class="choices" {disabled}>
  <legend>{label}</legend>
  {#each options as [option, text]}
    <label><input type="radio" {name} value={option} bind:group={value} />{text}</label>
  {/each}
</fieldset>
