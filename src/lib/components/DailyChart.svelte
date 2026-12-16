<!--
	@component
	First attempts per day as stacked columns, with the day's median time as a line on top.
	The line has its own scale (zero to the slowest day), so only its shape compares to the
	columns. The legend carries the numbers: totals by default, one day's while hovering.
-->
<script lang="ts">
	import {
		lastDays,
		median,
		sumCounts,
		totalAttempts,
		type Counts,
		type Days
	} from '#lib/practice.js';
	import { formatDuration } from '#lib/stopwatch.js';

	let { days, showTime }: { days: Days; showTime: boolean } = $props();

	const shownDays = 14;
	const dateFormat = new Intl.DateTimeFormat('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short'
	});
	/** Top to bottom. Slow is striped: its yellow and the lime look alike to color-blind readers. */
	const segments = [
		{ outcome: 'failed', fill: 'bg-failed' },
		{ outcome: 'slow', fill: 'bg-slow-striped' },
		{ outcome: 'correct', fill: 'bg-correct' }
	] as const;

	const formatTime = (time: number | undefined) =>
		time === undefined ? '–' : formatDuration(time);

	function describe({ correct, slow, failed }: Counts, time: number | undefined): string {
		return [
			`${correct} correct`,
			slow && `${slow} slow`,
			`${failed} failed`,
			showTime && time !== undefined && `median time ${formatDuration(time)}`
		]
			.filter(Boolean)
			.join(', ');
	}

	let columns = $derived(
		lastDays(days, shownDays).map((day) => ({
			...day,
			total: totalAttempts(day),
			time: median(day.times)
		}))
	);
	let max = $derived(Math.max(...columns.map((column) => column.total)));

	let slowest = $derived(Math.max(...columns.map((column) => column.time ?? 0)));
	/** In percent of the plot. Stays below the top edge, so the dots aren't cut off. */
	let points = $derived(
		!showTime || slowest === 0
			? []
			: columns.flatMap(({ time }, index) =>
					time === undefined
						? []
						: [{ x: ((index + 0.5) / shownDays) * 100, y: 100 - (time / slowest) * 92 }]
				)
	);
	let line = $derived(points.map(({ x, y }) => `${x},${y}`).join(' '));

	let hovered = $state<number>();
	let shown = $derived(
		hovered === undefined
			? {
					label: `Last ${shownDays} days`,
					counts: sumCounts(columns),
					time: median(columns.flatMap((column) => column.times))
				}
			: {
					label: dateFormat.format(columns[hovered].date),
					counts: columns[hovered],
					time: columns[hovered].time
				}
	);
</script>

{#snippet legend(label: string, value: number | string, key: string)}
	<div class="flex items-center gap-1.5">
		<span class={['rounded-[2px]', key]} aria-hidden="true"></span>
		<dt class="text-muted-foreground">{label}</dt>
		<dd class="font-medium tabular-nums">{value}</dd>
	</div>
{/snippet}

{#if max === 0}
	<p class="text-sm text-muted-foreground">
		{Object.keys(days).length
			? `No attempts in the last ${shownDays} days`
			: 'Your daily graph starts with the next attempt'}
	</p>
{:else}
	<div class="space-y-2 text-sm">
		<p class="text-muted-foreground">{shown.label}</p>
		<p class="sr-only">
			{columns
				.filter((column) => column.total)
				.map((column) => `${dateFormat.format(column.date)}: ${describe(column, column.time)}`)
				.join('; ')}
		</p>
		<div
			class="relative flex h-24 border-b"
			aria-hidden="true"
			onpointerleave={() => (hovered = undefined)}
		>
			{#each columns as column, index (column.date.getTime())}
				<!-- The whole slot reacts to hover, not just the (possibly tiny) column. -->
				<div
					class={[
						'flex flex-1 flex-col items-center justify-end gap-0.5 px-px',
						hovered !== undefined && hovered !== index && 'opacity-50'
					]}
					role="presentation"
					onpointerenter={() => (hovered = index)}
				>
					{#each segments as { outcome, fill } (outcome)}
						{#if column[outcome]}
							<div
								class={['min-h-1 w-full max-w-6 first:rounded-t-sm', fill]}
								style:height="{(column[outcome] / max) * 100}%"
							></div>
						{/if}
					{/each}
				</div>
			{/each}

			{#if points.length}
				<svg
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					class="pointer-events-none absolute inset-0 size-full fill-none"
					stroke-linejoin="round"
					stroke-linecap="round"
				>
					<!-- A card-colored outline keeps the line readable across the columns. -->
					<polyline
						points={line}
						class="stroke-card"
						stroke-width="6"
						vector-effect="non-scaling-stroke"
					/>
					<polyline
						points={line}
						class="stroke-foreground"
						stroke-width="2"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
				{#each points as { x, y } (x)}
					<!-- HTML rather than SVG circles, which the stretched viewBox would distort. -->
					<span
						class="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-foreground ring-2 ring-card"
						style:left="{x}%"
						style:top="{y}%"
					></span>
				{/each}
			{/if}
		</div>
		<dl class="flex flex-wrap gap-x-3 gap-y-1">
			{@render legend('Correct', shown.counts.correct, 'size-2 bg-correct')}
			{#if showTime || sumCounts(columns).slow}
				{@render legend('Slow', shown.counts.slow, 'size-2 bg-slow-striped')}
			{/if}
			{@render legend('Failed', shown.counts.failed, 'size-2 bg-failed')}
			{#if showTime}
				{@render legend('Median time', formatTime(shown.time), 'h-0.5 w-3 bg-foreground')}
			{/if}
		</dl>
	</div>
{/if}
