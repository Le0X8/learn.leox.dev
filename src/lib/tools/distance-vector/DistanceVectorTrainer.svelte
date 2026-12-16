<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import ExerciseTable from '#lib/trainer/ExerciseTable.svelte';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime} hintLabel="Show best distances">
	{#snippet visual(table)}
		<ExerciseTable {table} />
	{/snippet}
</Trainer>
