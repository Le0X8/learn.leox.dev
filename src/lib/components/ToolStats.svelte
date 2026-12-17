<script lang="ts">
	import { accuracy, totalAttempts, type PracticeSummary } from '#lib/practice.js';

	let { summary }: { summary: PracticeSummary } = $props();

	let attempts = $derived(totalAttempts(summary.counts));
	let stats = $derived([
		{ label: 'Accuracy', value: accuracy(summary.counts) },
		{ label: 'Attempts', value: attempts },
		{ label: 'Mastered', value: `${summary.tiers.mastered}/${summary.remaining.length}` }
	]);
</script>

{#if attempts}
	<!-- Equal widths, so the numbers line up between rows. -->
	<dl class="grid grid-cols-3 gap-x-4 sm:w-64 sm:text-right">
		{#each stats as { label, value } (label)}
			<div>
				<dt class="text-sm text-muted-foreground">{label}</dt>
				<dd class="text-base font-semibold tabular-nums">{value}</dd>
			</div>
		{/each}
	</dl>
{:else}
	<!-- The same size as the stats and their skeleton, so that the text next to it wraps the same way. -->
	<p class="flex h-11 items-center text-sm text-muted-foreground sm:w-64 sm:justify-end">
		No attempts yet
	</p>
{/if}
