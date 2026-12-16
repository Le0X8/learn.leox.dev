<!--
	@component
	Fills up with the exercises of today. The gap marks the minimum goal.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { minimumGoal } from '#lib/habit.js';

	interface Props {
		count: number;
		goal: number;
		done: boolean;
		/** Relative to the size of the ring. */
		strokeWidth?: number;
		class?: string;
		children?: Snippet;
	}

	let { count, goal, done, strokeWidth = 9, class: className, children }: Props = $props();

	let radius = $derived((100 - strokeWidth) / 2);
	let share = $derived(done ? 1 : Math.min(1, count / goal));
	let markerAngle = $derived((minimumGoal / goal) * 360);
</script>

<div class={['relative grid shrink-0 place-items-center', className]}>
	<svg viewBox="0 0 100 100" fill="none" class="absolute inset-0 -rotate-90" aria-hidden="true">
		<circle cx="50" cy="50" r={radius} stroke-width={strokeWidth} class="stroke-border" />
		<circle
			cx="50"
			cy="50"
			r={radius}
			stroke-width={strokeWidth}
			pathLength="1"
			stroke-dasharray="1 1"
			stroke-dashoffset={1 - share}
			class="stroke-primary transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"
		/>
		{#if goal > minimumGoal && !done}
			<line
				x1={100 - strokeWidth - 1}
				x2="101"
				y1="50"
				y2="50"
				stroke-width="3"
				transform="rotate({markerAngle} 50 50)"
				class="stroke-card"
			/>
		{/if}
	</svg>
	{@render children?.()}
</div>
