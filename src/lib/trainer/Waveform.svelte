<!--
	@component
	Digital signals over time, as in a simulator. Always as wide as the space allows.
-->
<script lang="ts">
	import { pulsesOf, type WaveformFigure } from './waveform';

	let { signals, step, labels, marks = [] }: WaveformFigure = $props();

	const left = 48;
	const right = 12;
	const row = 44;
	const high = 8;
	const low = 32;

	let slots = $derived(signals[0].levels.length);
	/** Drawn in real pixels, so the labels stay readable on phones. */
	let available = $state(0);
	let slotWidth = $derived(Math.min(28, (Math.min(available || 640, 640) - left - right) / slots));
	let width = $derived(left + slots * slotWidth + right);
	let bottom = $derived(signals.length * row);
	const x = (time: number) => left + (time / step) * slotWidth;
	let times = $derived(
		Array.from({ length: Math.floor((slots * step) / labels) + 1 }, (_, index) => index * labels)
	);

	/** Horizontal lines at the level of each slot, connected by the edges. */
	const path = (levels: string, top: number) =>
		[...levels]
			.map((level, slot) => {
				const y = top + (level === '1' ? high : low);
				return `${slot ? 'L' : 'M'}${left + slot * slotWidth},${y}H${left + (slot + 1) * slotWidth}`;
			})
			.join('');
</script>

<figure bind:clientWidth={available}>
	<svg {width} height={bottom + 24} aria-hidden="true" class="block">
		{#each times as time (time)}
			<line x1={x(time)} x2={x(time)} y1="0" y2={bottom} class="stroke-border" />
			<text
				x={x(time)}
				y={bottom + 16}
				text-anchor="middle"
				class="fill-muted-foreground text-xs tabular-nums"
			>
				{time}
			</text>
		{/each}
		{#each marks as mark (mark)}
			<line
				x1={x(mark)}
				x2={x(mark)}
				y1="0"
				y2={bottom}
				class="stroke-muted-foreground"
				stroke-dasharray="3 3"
			/>
		{/each}
		{#each signals as { name, levels }, index (name)}
			<text x="0" y={index * row + 25} class="fill-foreground font-mono text-sm">{name}</text>
			<path
				d={path(levels, index * row)}
				fill="none"
				stroke-width="2"
				stroke-linejoin="round"
				class={index ? 'stroke-primary' : 'stroke-foreground'}
			/>
		{/each}
	</svg>
	{#each signals as { name, levels } (name)}
		<p class="sr-only">
			{name} is 1 {pulsesOf(levels)
				.map(({ start, end }) => `from ${start * step} to ${end * step} ns`)
				.join(', ') || 'never'}
		</p>
	{/each}
	<figcaption class="text-sm text-muted-foreground">Time in ns</figcaption>
</figure>
