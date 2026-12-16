<!--
	@component
	Congestion window per round. Hovering or tapping shows exact values.
-->
<script lang="ts">
	import type { Figure } from './exercises';

	let { rounds, solved }: Figure = $props();

	/** Drawn in real pixels, so the labels stay readable on phones. */
	let available = $state(0);
	let width = $derived(available || 640);
	const height = 300;
	const margin = { top: 34, right: 12, bottom: 40, left: 40 };

	let active = $state<number>();

	let maximum = $derived(Math.ceil(Math.max(...rounds.map(({ window }) => window)) / 4) * 4);
	let step = $derived((width - margin.left - margin.right) / (rounds.length - 1));
	const x = (index: number) => margin.left + index * step;
	const y = (value: number) =>
		height - margin.bottom - (value / maximum) * (height - margin.top - margin.bottom);

	let line = $derived(rounds.map(({ window }, index) => `${x(index)},${y(window)}`).join(' '));

	const shortNames = {
		'slow start': 'SS',
		'congestion avoidance': 'CA',
		'fast recovery': 'FR'
	};

	/** Stretches with the same phase and threshold; they end where the next one starts. */
	let sections = $derived(
		rounds
			.map(({ phase, threshold }, index) => ({ phase, threshold, from: index }))
			.filter(
				({ phase, threshold }, index, all) =>
					!index || all[index - 1].phase !== phase || all[index - 1].threshold !== threshold
			)
			.map((section, index, all) => ({
				...section,
				to: all[index + 1]?.from ?? rounds.length - 1
			}))
	);

	function point(event: PointerEvent & { currentTarget: SVGSVGElement }) {
		const { left, width: shown } = event.currentTarget.getBoundingClientRect();
		const position = ((event.clientX - left) / shown) * width;
		active = Math.min(rounds.length - 1, Math.max(0, Math.round((position - margin.left) / step)));
	}
</script>

<figure class="max-w-3xl space-y-1" bind:clientWidth={available}>
	<svg
		viewBox="0 0 {width} {height}"
		class="w-full touch-pan-y"
		aria-hidden="true"
		onpointermove={point}
		onpointerdown={point}
		onpointerleave={() => (active = undefined)}
	>
		{#each Array.from({ length: maximum / 4 + 1 }, (_, index) => index * 4) as value (value)}
			<line
				x1={margin.left}
				x2={width - margin.right}
				y1={y(value)}
				y2={y(value)}
				class="stroke-border"
			/>
			{#if maximum <= 20 || value % 8 === 0}
				<text
					x={margin.left - 8}
					y={y(value)}
					text-anchor="end"
					dominant-baseline="central"
					class="fill-muted-foreground text-sm tabular-nums"
				>
					{value}
				</text>
			{/if}
		{/each}
		{#each rounds, index (index)}
			{#if (index + 1) % (rounds.length > 25 || width < 500 ? 5 : 2) === 0}
				<text
					x={x(index)}
					y={height - margin.bottom + 18}
					text-anchor="middle"
					class="fill-muted-foreground text-sm tabular-nums"
				>
					{index + 1}
				</text>
			{/if}
		{/each}

		{#if solved}
			{#each sections as { phase, threshold, from, to } (from)}
				{#if from}
					<line
						x1={x(from)}
						x2={x(from)}
						y1={margin.top - 12}
						y2={height - margin.bottom}
						class="stroke-muted-foreground"
						stroke-dasharray="2 3"
					/>
				{/if}
				<line
					x1={x(from)}
					x2={x(to)}
					y1={y(threshold)}
					y2={y(threshold)}
					class="stroke-foreground"
					stroke-width="1.5"
					stroke-dasharray="6 4"
				/>
				<text
					x={(x(from) + x(to)) / 2}
					y="14"
					text-anchor="middle"
					class="fill-foreground text-sm font-medium"
				>
					{shortNames[phase]}
				</text>
			{/each}
		{/if}

		{#if active !== undefined}
			<line
				x1={x(active)}
				x2={x(active)}
				y1={margin.top}
				y2={height - margin.bottom}
				class="stroke-muted-foreground"
			/>
		{/if}
		<polyline
			points={line}
			fill="none"
			class="stroke-primary"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		{#each rounds as { window }, index (index)}
			<circle
				cx={x(index)}
				cy={y(window)}
				r={index === active ? 6 : step < 14 ? 3 : 4}
				class="fill-primary stroke-card"
				stroke-width="1.5"
			/>
		{/each}
		<text
			x={(margin.left + width - margin.right) / 2}
			y={height - 4}
			text-anchor="middle"
			class="fill-muted-foreground text-sm"
		>
			Round
		</text>
	</svg>
	<p class="sr-only">
		Window per round: {rounds.map(({ window }, index) => `${index + 1}: ${window}`).join(', ')}
	</p>
	<figcaption class="min-h-5 text-sm text-muted-foreground">
		{#if active !== undefined}
			<span class="text-foreground">
				Round {active + 1}: {rounds[active].window}
				{rounds[active].window === 1 ? 'segment' : 'segments'}
			</span>
		{:else if solved}
			SS: slow start, CA: congestion avoidance, FR: fast recovery, dashed: ssthresh
		{:else}
			Congestion window in segments
		{/if}
	</figcaption>
</figure>
