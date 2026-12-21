<!--
	@component
	`Trainer` for the tools of IuF: draws their formulas and charts.
-->
<script lang="ts" generics="Kind extends string">
	import RichText from '#lib/components/RichText.svelte';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import type { TrainerState } from '#lib/trainer/state.svelte.js';
	import FinanceChart from './FinanceChart.svelte';
	import type { FinanceVisual } from './visual';

	interface Props {
		trainer: TrainerState<Kind, FinanceVisual>;
		trackTime: boolean;
	}
	let { trainer, trackTime }: Props = $props();
</script>

<Trainer {trainer} {trackTime} hintLabel="Show formula">
	{#snippet visual(shown: FinanceVisual)}
		{#if shown.type === 'formula'}
			<div class="space-y-2 rounded-md bg-muted/50 px-4 py-3 font-serif text-lg">
				{#each shown.lines as line (line)}
					<p><RichText text={line} /></p>
				{/each}
			</div>
		{:else}
			<FinanceChart {...shown} />
		{/if}
	{/snippet}
</Trainer>
