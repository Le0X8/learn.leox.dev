<!--
	@component
	Fills up with the exercises of today, in the style the user unlocked. The gap marks the minimum for the streak.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { RingStyle } from '#lib/achievements.js';
	import { achievements } from '#lib/achievements.svelte.js';
	import { ringColors } from '#lib/components/ring-colors.js';

	interface Props {
		count: number;
		goal: number;
		/** Marked by a gap. */
		minimum?: number;
		done: boolean;
		/** Relative to the size of the ring. */
		strokeWidth?: number;
		/** The chosen one if it is missing. */
		look?: RingStyle;
		/** For days with an overclocked run. */
		glowing?: boolean;
		class?: string;
		children?: Snippet;
	}

	let {
		count,
		goal,
		minimum,
		done,
		strokeWidth = 9,
		look,
		glowing,
		class: className,
		children
	}: Props = $props();

	const id = $props.id();
	let colors = $derived(ringColors[look ?? achievements.ring]);

	let radius = $derived((100 - strokeWidth) / 2);
	let share = $derived(done ? 1 : Math.min(1, count / goal));
</script>

<div class={['relative grid shrink-0 place-items-center', className]}>
	<svg
		viewBox="0 0 100 100"
		fill="none"
		class={[
			'absolute inset-0 size-full -rotate-90 overflow-visible',
			glowing && 'drop-shadow-[0_0_5px_var(--primary)] motion-safe:animate-pulse'
		]}
		aria-hidden="true"
	>
		<linearGradient id="{id}-colors" x1="0" y1="0" x2="1" y2="1">
			{#each colors as color, index (color)}
				<stop offset={colors.length > 1 ? index / (colors.length - 1) : 0} class={color} />
			{/each}
		</linearGradient>
		<circle cx="50" cy="50" r={radius} stroke-width={strokeWidth} class="stroke-border" />
		<circle
			cx="50"
			cy="50"
			r={radius}
			stroke-width={strokeWidth}
			pathLength="1"
			stroke-dasharray="1 1"
			stroke-dashoffset={1 - share}
			stroke="url(#{id}-colors)"
			class="transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"
		/>
		{#if minimum && goal > minimum && !done}
			<line
				x1={100 - strokeWidth - 1}
				x2="101"
				y1="50"
				y2="50"
				stroke-width="3"
				transform="rotate({(minimum / goal) * 360} 50 50)"
				class="stroke-card"
			/>
		{/if}
	</svg>
	{@render children?.()}
</div>
