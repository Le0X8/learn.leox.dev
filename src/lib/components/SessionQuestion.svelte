<!--
	@component
	Shows the current question of a run or a boss fight. Mount it in a `{#key}` block.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import SingleQuestion from '#lib/components/SingleQuestion.svelte';
	import type { QuestionSession } from '#lib/question-session.svelte.js';
	import type { QuestionContext } from '#lib/trainer/question-context.js';

	interface Props {
		session: QuestionSession;
		/** After the answer that decides the result. */
		oncomplete: () => void;
	}

	let { session, oncomplete }: Props = $props();

	const { component, question } = untrack(() => {
		const { question, component, hints } = session;
		const context: QuestionContext = {
			kind: question.kind,
			difficulty: question.difficulty,
			target: question.target,
			hints,
			get nextLabel() {
				return session.complete ? 'See the result' : 'Next question';
			},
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
