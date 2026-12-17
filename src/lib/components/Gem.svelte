<!--
	@component
	A topic as a gem. Its color is the difficulty; it gets more solid with each tier, and goes dull before it fades.
-->
<script lang="ts">
	import type { Tier } from '#lib/mastery.js';
	import type { Difficulty } from '#lib/trainer/exercise.js';

	interface Props {
		tier: Tier;
		/** Without one, it has the color of the text. */
		difficulty?: Difficulty;
		dull?: boolean;
	}

	let { tier, difficulty, dull = false }: Props = $props();

	const colors = { easy: 'text-easy', medium: 'text-medium', hard: 'text-hard' };
</script>

<svg
	viewBox="0 0 16 16"
	class={[
		'size-4.5 shrink-0',
		tier === 'new' ? 'text-muted-foreground/50' : difficulty && colors[difficulty],
		dull && 'opacity-45 saturate-25 dark:opacity-60 dark:saturate-50'
	]}
	fill="none"
	stroke="currentColor"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if tier === 'new'}
		<path d="M8 5.5 10.5 8 8 10.5 5.5 8Z" />
	{:else if tier === 'mastered'}
		<path d="M4 2h8l3 4-7 8.5L1 6Z" fill="currentColor" />
		<g stroke="none">
			<path d="M4 2h8l-1.5 4h-5Z" fill="#fff" opacity=".55" />
			<path d="M4 2 1 6h4.5Z" fill="#fff" opacity=".25" />
			<path d="M5.5 6h5L8 14.5Z" fill="#fff" opacity=".15" />
			<path d="M15 6h-4.5L8 14.5Z" fill="#000" opacity=".25" />
		</g>
		{#if !dull}<path class="glint" d="M4 2h8l-1.5 4h-5Z" fill="#fff" stroke="none" />{/if}
	{:else}
		<path
			d="M4 2h8l3 4-7 8.5L1 6Z"
			fill={tier === 'solid' ? 'currentColor' : 'none'}
			fill-opacity=".3"
			stroke-dasharray={tier === 'progress' ? '2 1.6' : undefined}
		/>
		{#if tier === 'solid'}<path d="M1 6h14M5.5 6 8 14.5 10.5 6" stroke-width=".75" />{/if}
	{/if}
</svg>

<style>
	.glint {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.glint {
			animation: glint 7s var(--glint-delay, 0s) infinite;
		}
	}

	@keyframes glint {
		4% {
			opacity: 0.8;
		}
		10% {
			opacity: 0;
		}
	}
</style>
