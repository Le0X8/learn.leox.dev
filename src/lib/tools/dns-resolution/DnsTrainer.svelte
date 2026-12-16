<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import type { CustomField } from '#lib/trainer/exercise.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import { parsePath, type Host } from './exercises';
	import { trainer } from './progress.svelte';
	import QueryDiagram from './QueryDiagram.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<Trainer {trainer} {trackTime}>
	{#snippet customField({ field, value, setValue, done }: CustomField)}
		<QueryDiagram
			path={parsePath(done ? field.answer : value)}
			onchange={(path: Host[]) => setValue(path.join(' '))}
			readonly={done}
		/>
	{/snippet}
</Trainer>
