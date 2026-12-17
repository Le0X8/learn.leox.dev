<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime} />
