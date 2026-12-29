<script lang="ts">
let { text }: { text: string } = $props();
</script>

<button type="button" class="tooltip" aria-label={text} data-tooltip={text}>?</button>
