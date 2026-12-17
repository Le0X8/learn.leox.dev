<!--
	@component
	The end of a mock exam: grade, points per task, and the topics that cost the most.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { tools, type Course } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { gradeOf, hasPassed, losses, sum, tasksOf, type ExamPaper } from '#lib/exam.js';

	let { course, paper }: { course: Course; paper: ExamPaper } = $props();

	const shownLosses = 5;

	let earned = $derived(paper.earned ?? []);
	let points = $derived(sum(earned));
	let total = $derived(sum(paper.questions.map(({ points }) => points)));
	let grade = $derived(gradeOf(points, total));
	let worst = $derived(losses(paper).slice(0, shownLosses));
	let tasks = $derived(
		tasksOf(course, paper.questions).map(({ group, positions }) => ({
			group,
			earned: sum(positions.map((position) => earned[position])),
			total: sum(positions.map((position) => paper.questions[position].points))
		}))
	);
</script>

<Card.Root role="region" aria-label="Result">
	<Card.Content class="grid gap-x-12 gap-y-8 md:grid-cols-2">
		<div>
			<h2 class="text-2xl font-semibold tracking-tight">
				{hasPassed(grade) ? 'Passed' : 'Not passed yet'}
			</h2>
			<dl class="mt-4 flex flex-wrap gap-x-12 gap-y-4 tabular-nums">
				<div class="flex flex-col-reverse">
					<dt class="text-muted-foreground">estimated grade <GermanTerm term="Note" /></dt>
					<dd class="text-5xl leading-none font-semibold">{grade}</dd>
				</div>
				<div class="flex flex-col-reverse">
					<dt class="text-muted-foreground">of {total} points</dt>
					<dd class="text-5xl leading-none font-semibold">{points}</dd>
				</div>
			</dl>
			<p class="mt-4 max-w-prose font-serif text-lg leading-snug text-muted-foreground">
				Estimated with a common scale: half of the points to pass, 95% for a 1.0. The real exam may
				have another one.
			</p>
		</div>

		<div>
			<h3 class="text-base font-medium">Points by task</h3>
			<ul class="mt-3 space-y-3">
				{#each tasks as { group, earned, total } (group.slug)}
					<li>
						<p class="flex justify-between gap-x-4">
							<span lang="de" class="truncate font-medium">{group.title}</span>
							<span class="shrink-0 text-muted-foreground tabular-nums">{earned} of {total}</span>
						</p>
						<div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
							<div class="h-full bg-primary" style:width="{(earned / total) * 100}%"></div>
						</div>
					</li>
				{/each}
			</ul>
		</div>

		{#if worst.length}
			<div class="md:col-span-2">
				<h3 class="text-base font-medium">Cost you the most points</h3>
				<ul class="mt-3 grid gap-x-12 gap-y-2 md:grid-cols-2">
					{#each worst as { question, lost }, index (index)}
						{@const Icon = tools[question.tool].icon}
						<li class="flex items-center gap-x-2">
							<Icon class="size-4 shrink-0 text-primary" aria-hidden="true" />
							<a
								href={resolve('/[course]/[tool]', { course: course.slug, tool: question.tool })}
								title={tools[question.tool].title}
								class="truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
							>
								{question.name}
							</a>
							<DifficultyBadge difficulty={question.difficulty} />
							<span class="ml-auto shrink-0 pl-2 text-muted-foreground tabular-nums">
								−{lost}
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</Card.Content>
</Card.Root>
