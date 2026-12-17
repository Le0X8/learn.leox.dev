<!--
	@component
	Shows the current question of a run. Mount it in a `{#key}` block.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import SingleQuestion from '#lib/components/SingleQuestion.svelte';
	import type { RunSession } from '#lib/run-session.svelte.js';
	import { runTypes } from '#lib/runs.js';
	import type { QuestionContext } from '#lib/trainer/question-context.js';

	interface Props {
		session: RunSession;
		/** After the last answer. */
		oncomplete: () => void;
	}

	let { session, oncomplete }: Props = $props();

	const { component, question } = untrack(() => {
		const { question, index, questions, type, component } = session;
		const context: QuestionContext = {
			kind: question.kind,
			difficulty: question.difficulty,
			target: question.target,
			hints: runTypes[type].hints,
			nextLabel: index === questions.length - 1 ? 'See the result' : 'Next question',
			onanswer(correct, time) {
				session.answer(correct, time);
				if (session.complete) oncomplete();
			},
			onnext: () => session.next()
		};
		return { component, question: context };
	});
</script>

<SingleQuestion {component} {question} />
