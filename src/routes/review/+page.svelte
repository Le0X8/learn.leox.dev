<script lang="ts">
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import { loadComponents, tools, type ToolComponents } from '#lib/catalog/index.js';
	import DailyStatus from '#lib/components/DailyStatus.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import RichText from '#lib/components/RichText.svelte';
	import SingleQuestion from '#lib/components/SingleQuestion.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { dueOn, reviewIntervals, type Mistake } from '#lib/mistakes.js';
	import { mistakes, reviewable } from '#lib/mistakes.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay } from '#lib/planner.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import type { QuestionContext } from '#lib/trainer/question-context.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let today = $state(currentDay());
	let all = $derived(saved.ready ? reviewable(data.summaries) : []);
	let due = $derived(dueOn(all, today));
	let later = $derived(all.filter((mistake) => !due.includes(mistake)));

	/** The questions that were due at the start, as answers change the list. */
	let session = $state.raw<{ questions: readonly Mistake[]; components: ToolComponents }>();
	let index = $state(0);
	let correct = $state(0);
	let loading = $state(false);
	let loadingFailed = $state(false);
	let running = $derived(session !== undefined && index < session.questions.length);

	async function start() {
		loading = true;
		loadingFailed = false;
		try {
			const questions = due;
			const components = await loadComponents(questions.map(({ tool }) => tool));
			session = { questions, components };
			index = 0;
			correct = 0;
		} catch {
			loadingFailed = true;
		}
		loading = false;
	}

	function contextOf(mistake: Mistake, isLast: boolean): QuestionContext {
		return {
			kind: mistake.kind,
			difficulty: mistake.difficulty,
			exercise: mistake,
			hints: true,
			nextLabel: isLast ? 'Finish review' : 'Next question',
			// A wrong answer is already back in the list, like every other mistake.
			onanswer(isCorrect) {
				if (!isCorrect) return;
				mistakes.pass(mistake);
				correct++;
			},
			onnext: () => index++
		};
	}

	function whenDue(day: number) {
		const days = day - today;
		return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
	}
	const questions = (count: number) => `${count} ${count === 1 ? 'question' : 'questions'}`;
</script>

<svelte:head>
	<title>Review · zufaulzumlernen</title>
</svelte:head>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

{#snippet list(title: string, items: readonly Mistake[])}
	<section>
		<h2 class="text-lg font-medium">{title}</h2>
		<ul class="mt-3 divide-y rounded-xl border bg-card">
			{#each items as mistake (mistake)}
				{@const { tool, name, difficulty, question, step, due } = mistake}
				{@const Icon = tools[tool].icon}
				<li class="flex gap-3 px-4 py-3">
					<Icon class="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
					<div class="min-w-0 flex-1">
						<p class="line-clamp-2 font-serif text-lg leading-snug"><RichText text={question} /></p>
						<div
							class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
						>
							<span>{tools[tool].title}</span>
							<span>{name}</span>
							<DifficultyBadge {difficulty} />
							<span class="ml-auto flex items-center gap-2">
								<span
									class="flex gap-1"
									role="img"
									aria-label="{step} of {reviewIntervals.length} reviews correct"
									title="{step} of {reviewIntervals.length} reviews correct"
								>
									{#each reviewIntervals as interval, position (interval)}
										<span
											class={['size-2 rounded-full', position < step ? 'bg-primary' : 'bg-border']}
										></span>
									{/each}
								</span>
								{whenDue(due)}
							</span>
						</div>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/snippet}

<!-- At least as tall as the screen, so that the footer doesn't jump between questions. -->
<div class="min-h-svh">
	{#if session && running}
		{@const mistake = session.questions[index]}
		<div class="mb-4 space-y-3">
			<div class="flex items-center justify-between gap-x-4">
				<h1 class="text-xl font-semibold tracking-tight">Mistake review</h1>
				<Button variant="outline" size="sm" onclick={() => (session = undefined)}>Stop</Button>
			</div>
			<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
				<span class="font-medium text-foreground tabular-nums">
					Question {index + 1} of {session.questions.length}
				</span>
				<span aria-hidden="true">·</span>
				<span>{tools[mistake.tool].title}</span>
				<span aria-hidden="true">·</span>
				<span>{mistake.name}</span>
				<DifficultyBadge difficulty={mistake.difficulty} />
			</div>
		</div>
		{#key index}
			<SingleQuestion
				component={session.components[mistake.tool]!}
				question={contextOf(mistake, index === session.questions.length - 1)}
			/>
		{/key}
	{:else}
		<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<h1 class="text-2xl font-semibold tracking-tight">
				Mistake review <GermanTerm term="Fehlerwiederholung" />
			</h1>
			<DailyStatus />
		</div>

		{#if !saved.ready}
			<Skeleton class="h-(--review-height,6rem) w-full rounded-xl" />
		{:else}
			<div {@attach rememberHeight('review')}>
				<Card.Root>
					<Card.Content
						class="flex flex-row flex-wrap items-center justify-between gap-x-8 gap-y-4"
					>
						<div class="max-w-prose min-w-0 flex-1 basis-64">
							<h2 class="text-lg font-medium" role="status">
								{#if session}
									{correct} of {questions(session.questions.length)} correct
								{:else if due.length}
									{questions(due.length)} due today
								{:else if later.length}
									Nothing to review today
								{:else}
									No open mistakes
								{/if}
							</h2>
							<p class="mt-1 font-serif text-lg leading-snug text-muted-foreground">
								Questions you got wrong come back after {reviewIntervals[0]} day, then after {reviewIntervals[1]}
								and {reviewIntervals[2]} more. One more mistake starts over. Once all three reviews are
								correct, a question leaves the list.
							</p>
							{#if mistakes.learned}
								<p class="mt-2">{questions(mistakes.learned)} learned this way so far.</p>
							{/if}
							{#if loadingFailed}
								<p role="alert" class="mt-2 text-destructive">
									The questions could not be loaded. Check your connection and try again.
								</p>
							{/if}
						</div>
						{#if due.length}
							<Button disabled={loading} onclick={start}>
								{#if loading}<LoaderCircleIcon class="animate-spin" />{/if}
								Start review
							</Button>
						{/if}
					</Card.Content>
				</Card.Root>
				{#if all.length}
					<div class="mt-8 space-y-8">
						{#if due.length}{@render list('Due today', due)}{/if}
						{#if later.length}{@render list('Coming up', later)}{/if}
					</div>
				{/if}
			</div>
		{/if}
	{/if}
</div>
