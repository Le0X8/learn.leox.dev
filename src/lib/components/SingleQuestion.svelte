<!--
	@component
	Shows one question of any tool. Mount it in a `{#key}` block, as each one gets its own context.
-->
<script lang="ts">
	import { untrack, type Component } from 'svelte';
	import type { ToolProps } from '#lib/catalog/index.js';
	import { setQuestion, type QuestionContext } from '#lib/trainer/question-context.js';

	interface Props {
		/** The tool it belongs to. */
		component: Component<ToolProps>;
		question: QuestionContext;
	}

	let { component, question }: Props = $props();

	const Tool = untrack(() => {
		setQuestion(question);
		return component;
	});
</script>

<Tool trackTime={false} />
