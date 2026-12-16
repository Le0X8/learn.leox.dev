<!--
	@component
	The icon is our own: the signal icons of lucide are too thin to show a color at this size.
-->
<script lang="ts" module>
	const styles = {
		easy: { label: 'Easy', bars: 1, color: 'text-easy' },
		medium: { label: 'Medium', bars: 2, color: 'text-medium' },
		hard: { label: 'Hard', bars: 3, color: 'text-hard' }
	};
</script>

<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import type { Difficulty } from '#lib/trainer/exercise.js';

	let { difficulty, class: className }: { difficulty: Difficulty; class?: string } = $props();

	let { label, bars, color } = $derived(styles[difficulty]);
</script>

<Badge variant="outline" class={className}>
	<svg viewBox="0 0 12 12" fill="currentColor" class={color} aria-hidden="true">
		{#each [5, 8, 11] as height, index (height)}
			<rect
				x={index * 4 + 0.5}
				y={11.5 - height}
				width="3"
				{height}
				rx="1"
				opacity={index < bars ? 1 : 0.25}
			/>
		{/each}
	</svg>
	{label}
</Badge>
