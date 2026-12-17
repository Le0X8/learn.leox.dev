<!--
	@component
	A single question of a run, drawn by the tool it belongs to. There is only one attempt.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import { untrack } from 'svelte';
	import { celebrate } from '#lib/components/celebrate.js';
	import { timeTracking } from '#lib/time-tracking.svelte.js';
	import ExerciseCard from './ExerciseCard.svelte';
	import type { TrainerProps } from './props';
	import { recordAnswer } from './record-answer';
	import type { RunContext } from './run-context';

	let {
		run,
		trainer,
		hintLabel,
		visual,
		customField
	}: { run: RunContext } & TrainerProps<Kind, Visual> = $props();

	const exercise = untrack(() => {
		const kind = trainer.allKinds.find((kind) => kind === run.kind);
		const { hint, ...exercise } = trainer.nextExercise(kind, run.difficulty);
		return run.hints ? { ...exercise, hint } : exercise;
	});

	function recordResult(correct: boolean, time: number) {
		const { target } = run;
		const tracked = timeTracking.isOn(trainer.definition.slug);
		celebrate(recordAnswer(trainer, exercise, correct, time, tracked, target));
		run.onanswer(correct, time);
	}
</script>

<ExerciseCard
	{exercise}
	target={run.target}
	trackTime
	singleAttempt
	nextLabel={run.nextLabel}
	{hintLabel}
	{visual}
	{customField}
	onresult={recordResult}
	onnext={run.onnext}
/>
