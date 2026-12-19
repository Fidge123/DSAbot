<script lang="ts">
import type { Snippet } from "svelte";

let { title, command, children }: { title: string; command: string; children: Snippet } = $props();
</script>

<section class="group">
  <div>
    <h2>{title}</h2>
    {@render children()}
  </div>
  <div class="input-group output">
    <code>{command}</code>
  </div>
</section>
