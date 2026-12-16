<script lang="ts">
	import MetricGrid from '#lib/components/MetricGrid.svelte';
	import type { PracticeSummary } from '#lib/practice.js';
	import { formatDuration } from '#lib/stopwatch.js';

	let { summary, showTime }: { summary: PracticeSummary; showTime: boolean } = $props();

	let { correct, slow, failed } = $derived(summary.counts);
	let metrics = $derived([
		{ label: 'Correct', value: correct },
		...(showTime || slow
			? [{ label: 'Slow', title: 'Correct, but over the target time', value: slow }]
			: []),
		{ label: 'Failed', value: failed },
		{ label: 'Streak', value: summary.streak },
		...(showTime
			? [
					{
						label: 'Median time',
						value: summary.medianTime === undefined ? '–' : formatDuration(summary.medianTime)
					}
				]
			: [])
	]);
</script>

<MetricGrid {metrics} />
