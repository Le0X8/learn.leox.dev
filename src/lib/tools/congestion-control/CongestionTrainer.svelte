<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import type { Figure } from './exercises';
	import { trainer } from './progress.svelte';
	import WindowChart from './WindowChart.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime}>
	{#snippet visual(figure: Figure)}
		<WindowChart {...figure} />
	{/snippet}
</Trainer>
