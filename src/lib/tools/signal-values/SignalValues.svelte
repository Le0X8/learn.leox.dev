<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import Waveform from '#lib/trainer/Waveform.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime}>
	{#snippet visual(figure)}
		<Waveform {...figure} />
	{/snippet}
</Trainer>
