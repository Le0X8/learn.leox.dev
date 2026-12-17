<!--
	@component
	Shows the current question of a run. Mount it in a `{#key}` block, as each one gets its own context.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { RunSession } from '#lib/run-session.svelte.js';
	import { runTypes } from '#lib/runs.js';
	import { setRun } from '#lib/trainer/run-context.js';

	interface Props {
		session: RunSession;
		/** After the last answer. */
		oncomplete: () => void;
	}

	let { session, oncomplete }: Props = $props();

	const Tool = untrack(() => {
		const { question, index, questions, type } = session;
		setRun({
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
		});
		return session.component;
	});
</script>

<Tool trackTime />
