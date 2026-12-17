<!--
	@component
	What every exercise tool renders: its complete page, or only a single question for runs, reviews and
	exams. Tools supply a `TrainerState` and, if needed, snippets for their own visuals and inputs.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import type { TrainerProps } from './props';
	import { getQuestion } from './question-context';
	import SingleExercise from './SingleExercise.svelte';
	import TrainerPage from './TrainerPage.svelte';

	let props: TrainerProps<Kind, Visual> = $props();

	const question = getQuestion();
</script>

{#if question}
	<SingleExercise {question} {...props} />
{:else}
	<TrainerPage {...props} />
{/if}
