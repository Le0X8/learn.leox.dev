<!--
	@component
	The questions of a mock exam, one at a time and in any order. Once it is handed in, with solutions.
-->
<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import type { Course, ToolComponents } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import SingleQuestion from '#lib/components/SingleQuestion.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { isAnswered, tasksOf, type ExamPaper } from '#lib/exam.js';
	import { exams } from '#lib/exams.svelte.js';
	import type { QuestionContext } from '#lib/trainer/question-context.js';

	interface Props {
		course: Course;
		paper: ExamPaper;
		components: ToolComponents;
	}

	let { course, paper, components }: Props = $props();

	let position = $state(0);

	let { questions, answers, earned } = $derived(paper);
	let tasks = $derived(tasksOf(course, questions));
	let task = $derived(tasks.findIndex(({ positions }) => positions.includes(position)));
	let question = $derived(questions[position]);

	const points = (count: number) => `${count} ${count === 1 ? 'point' : 'points'}`;
	const step = (by: number) => (position = (position + by + questions.length) % questions.length);

	function stateOf(index: number) {
		if (!earned) return isAnswered(answers[index]) ? 'answered' : 'empty';
		if (earned[index] === questions[index].points) return 'correct';
		return earned[index] ? 'partly correct' : 'wrong';
	}

	function contextOf(index: number): QuestionContext {
		const { kind, difficulty } = questions[index];
		return {
			kind,
			difficulty,
			exercise: questions[index],
			hints: false,
			nextLabel: 'Next question',
			onnext: () => step(1),
			exam: {
				answers: answers[index],
				handedIn: earned !== undefined,
				onchange: (changed) => exams.answer(course.slug, index, changed)
			}
		};
	}
</script>

<nav aria-label="Questions" class="flex flex-wrap gap-x-6 gap-y-3">
	{#each tasks as { group, positions }, index (group.slug)}
		<div>
			<p class={['text-xs', index === task ? 'text-primary' : 'text-muted-foreground']}>
				<span lang="de">{group.title}</span>
			</p>
			<div class="mt-1 flex flex-wrap gap-1">
				{#each positions as number (number)}
					{@const state = stateOf(number)}
					<button
						type="button"
						aria-label="Question {number + 1}, {state}"
						aria-current={number === position ? 'true' : undefined}
						onclick={() => (position = number)}
						class={[
							'h-8 min-w-8 rounded-md border border-b-4 px-1 text-sm tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
							{
								answered: 'border-b-primary',
								empty: '',
								correct: 'border-b-correct',
								'partly correct': 'border-b-slow',
								wrong: 'border-b-failed'
							}[state],
							number === position ? 'bg-foreground text-background' : 'hover:bg-muted'
						]}
					>
						{number + 1}
					</button>
				{/each}
			</div>
		</div>
	{/each}
</nav>

<div class="mt-6 mb-4 flex items-center justify-between gap-x-4">
	<div class="min-w-0">
		<h2 class="text-lg font-medium">
			Question {position + 1}
			<span class="font-normal text-muted-foreground tabular-nums">
				· {earned ? `${earned[position]} of ` : ''}{points(question.points)}
			</span>
		</h2>
		<p class="flex items-center gap-x-2 text-sm text-muted-foreground">
			<span class="truncate">{question.name}</span>
			<DifficultyBadge difficulty={question.difficulty} />
		</p>
	</div>
	<div class="flex shrink-0 gap-2">
		<Button variant="outline" size="icon" aria-label="Previous question" onclick={() => step(-1)}>
			<ChevronLeftIcon />
		</Button>
		<Button
			variant="outline"
			size="icon"
			aria-label="Skip to the next question"
			onclick={() => step(1)}
		>
			<ChevronRightIcon />
		</Button>
	</div>
</div>

{#key position}
	<SingleQuestion component={components[question.tool]!} question={contextOf(position)} />
{/key}
