<!--
	@component
	What every exercise tool renders: its complete page, or only a single question during a run.
	Tools supply a `TrainerState` and, if needed, snippets for their own visuals and inputs.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import type { TrainerProps } from './props';
	import { getRun } from './run-context';
	import RunExercise from './RunExercise.svelte';
	import TrainerPage from './TrainerPage.svelte';

	let props: TrainerProps<Kind, Visual> = $props();

	const run = getRun();
</script>

{#if run}
	<RunExercise {run} {...props} />
{:else}
	<TrainerPage {...props} />
{/if}
