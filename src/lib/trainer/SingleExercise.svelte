<!--
	@component
	A single question of a run, a review or an exam, drawn by the tool it belongs to. There is only one attempt.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import { untrack } from 'svelte';
	import { celebrate } from '#lib/components/celebrate.js';
	import { targetTime } from './exercise';
	import ExerciseCard from './ExerciseCard.svelte';
	import type { TrainerProps } from './props';
	import type { QuestionContext } from './question-context';
	import { recordAnswer } from './record-answer';

	let {
		question,
		trainer,
		hintLabel,
		visual,
		customField
	}: { question: QuestionContext } & TrainerProps<Kind, Visual> = $props();

	const exercise = untrack(() => {
		const { difficulty, exercise: ref, hints } = question;
		const kind = trainer.allKinds.find((kind) => kind === question.kind);
		const { hint, ...exercise } =
			ref && kind
				? trainer.replay({ kind, difficulty, ...ref })
				: trainer.nextExercise(kind, difficulty);
		return hints ? { ...exercise, hint } : exercise;
	});
	let target = $derived(question.target ?? targetTime(trainer.definition, exercise));

	function recordResult(correct: boolean, time: number) {
		celebrate(
			recordAnswer(trainer, exercise, correct, time, question.target !== undefined, target)
		);
		question.onanswer?.(correct, time);
	}
</script>

<ExerciseCard
	{exercise}
	{target}
	trackTime={question.target !== undefined}
	singleAttempt
	nextLabel={question.nextLabel}
	exam={question.exam}
	{hintLabel}
	{visual}
	{customField}
	onresult={recordResult}
	onnext={question.onnext}
/>
