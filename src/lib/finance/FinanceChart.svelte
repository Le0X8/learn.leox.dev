<!--
	@component
	One or two curves with labeled axes, such as the net present value over the interest rate.
-->
<script lang="ts">
	import { short } from './numbers';
	import type { FinanceVisual } from './visual';

	type Props = Omit<Extract<FinanceVisual, { type: 'chart' }>, 'type'>;
	let { series, xLabel, yLabel, xStep, yStep, dots = false }: Props = $props();

	const left = 52;
	const right = 16;
	const top = 12;
	const height = 240;
	const bottom = top + height;

	/** Drawn in real pixels, so the labels stay readable on phones. */
	let available = $state(0);
	let width = $derived(Math.min(available || 560, 560));

	let all = $derived(series.flatMap(({ points }) => points));
	/** Whole steps around all values, and zero is always visible. */
	const rangeOf = (values: number[], size: number) => [
		Math.floor(Math.min(0, ...values) / size + 1e-9) * size,
		Math.ceil(Math.max(0, ...values) / size - 1e-9) * size
	];
	let [xMin, xMax] = $derived(
		rangeOf(
			all.map(([x]) => x),
			xStep
		)
	);
	let [yMin, yMax] = $derived(
		rangeOf(
			all.map(([, y]) => y),
			yStep
		)
	);
	let x = $derived(
		(value: number) => left + ((value - xMin) / (xMax - xMin)) * (width - left - right)
	);
	let y = $derived((value: number) => bottom - ((value - yMin) / (yMax - yMin)) * height);

	const ticks = (min: number, max: number, size: number) =>
		Array.from({ length: Math.round((max - min) / size) + 1 }, (_, index) => min + index * size);
	const path = (points: readonly (readonly [number, number])[]) =>
		points.map(([px, py], index) => `${index ? 'L' : 'M'}${x(px)},${y(py)}`).join('');
	/** The second curve is dashed, so that it doesn't depend on the color. */
	const strokes = ['stroke-primary', 'stroke-foreground'];
	const fills = ['fill-primary', 'fill-foreground'];
</script>

<figure bind:clientWidth={available}>
	<figcaption class="mb-1 flex flex-wrap gap-x-5 text-sm text-muted-foreground">
		<span>{yLabel}</span>
		{#if series.length > 1}
			{#each series as { name }, index (name)}
				<span class="flex items-center gap-1.5 text-foreground">
					<svg width="22" height="4" aria-hidden="true">
						<line
							x2="22"
							y1="2"
							y2="2"
							stroke-width="2"
							stroke-dasharray={index ? '5 4' : undefined}
							class={strokes[index]}
						/>
					</svg>
					{name}
				</span>
			{/each}
		{/if}
	</figcaption>
	<svg {width} height={bottom + 24} aria-hidden="true" class="block">
		{#each ticks(yMin, yMax, yStep) as value (value)}
			<line
				x1={left}
				x2={width - right}
				y1={y(value)}
				y2={y(value)}
				class={Math.abs(value) < yStep / 1000 ? 'stroke-muted-foreground' : 'stroke-border'}
			/>
			<text
				x={left - 8}
				y={y(value) + 4}
				text-anchor="end"
				class="fill-muted-foreground text-xs tabular-nums"
			>
				{short(value, 2)}
			</text>
		{/each}
		{#each ticks(xMin, xMax, xStep) as value (value)}
			<line x1={x(value)} x2={x(value)} y1={top} y2={bottom} class="stroke-border" />
			<text
				x={x(value)}
				y={bottom + 16}
				text-anchor="middle"
				class="fill-muted-foreground text-xs tabular-nums"
			>
				{short(value, 2)}
			</text>
		{/each}
		{#each series as { name, points }, index (name)}
			<path
				d={path(points)}
				fill="none"
				stroke-width="2"
				stroke-linejoin="round"
				stroke-dasharray={index ? '5 4' : undefined}
				class={strokes[index]}
			/>
			{#if dots}
				{#each points as [px, py] (px)}
					<circle cx={x(px)} cy={y(py)} r="4" class={fills[index]} />
				{/each}
			{/if}
		{/each}
	</svg>
	<p class="text-sm text-muted-foreground">{xLabel}</p>
	{#each series as { name, points } (name)}
		<p class="sr-only">
			{name}: {points.map(([px, py]) => `${short(py, 2)} at ${short(px, 2)}`).join(', ')}
		</p>
	{/each}
</figure>
