<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import type { Figure } from './exercises';
	import GraphView from './GraphView.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime}>
	{#snippet visual(figure: Figure)}
		<GraphView {...figure} />
	{/snippet}
</Trainer>
