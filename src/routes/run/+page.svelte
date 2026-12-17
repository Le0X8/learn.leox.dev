<script lang="ts">
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import { resolve } from '$app/paths';
	import { tools } from '#lib/catalog/index.js';
	import { celebrate } from '#lib/components/celebrate.js';
	import DailyStatus from '#lib/components/DailyStatus.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import { runIcons } from '#lib/components/run-icons.js';
	import RunResult from '#lib/components/RunResult.svelte';
	import SessionGuard from '#lib/components/SessionGuard.svelte';
	import SessionQuestion from '#lib/components/SessionQuestion.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { finishRun, todaysCourses } from '#lib/daily.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay } from '#lib/planner.js';
	import { RunSession } from '#lib/run-session.svelte.js';
	import { rememberRows } from '#lib/reserved-height.js';
	import {
		awayLimit,
		intensiveRuns,
		planRun,
		runLength,
		runsOn,
		runTypes,
		type RunType
	} from '#lib/runs.js';
	import { runs } from '#lib/runs.svelte.js';
	import { formatDuration } from '#lib/stopwatch.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let today = $state(currentDay());
	let { plan, shown } = $derived(
		saved.ready ? todaysCourses(data.summaries, today) : { plan: undefined, shown: [] }
	);
	let types = $derived(plan ? runsOn(plan) : []);
	let next = $derived(types.find((type) => !runs.result(today, type)));

	let session = $state.raw<RunSession>();
	let loading = $state(false);
	let loadingFailed = $state(false);
	let leaving = $state(false);

	async function start(type: RunType) {
		const questions = planRun(
			shown.flatMap(({ tools }) => tools.map(({ tool, summarize }) => ({ tool, ...summarize() }))),
			type
		);
		loading = true;
		loadingFailed = false;
		try {
			session = await RunSession.start(type, questions, today);
		} catch {
			loadingFailed = true;
		}
		loading = false;
	}

	function complete() {
		if (session) celebrate(finishRun(session.result));
	}
</script>

<svelte:head>
	<title>Daily run · zufaulzumlernen</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (!session?.running) today = currentDay();
	}}
/>

{#snippet empty()}
	<Card.Root>
		<Card.Content>
			<p>
				Runs ask about the courses of the day.
				<a href={resolve('/')} class="font-medium text-primary underline underline-offset-4">
					Bookmark a course
				</a>
				to get started.
			</p>
		</Card.Content>
	</Card.Root>
{/snippet}

<SessionGuard
	bind:leaving
	{session}
	title="End this run?"
	description="Your answers still count, but the run has to be started again from the first question."
	action="End run"
	onend={() => (session = undefined)}
/>

<!-- At least as tall as the screen, so that the footer doesn't jump between questions. -->
<div class="min-h-svh">
	{#if session?.running}
		{@const { question, index, questions, answers, correct, time } = session}
		<div class="mb-4 space-y-3">
			<div class="flex items-center justify-between gap-x-4">
				<h1 class="text-xl font-semibold tracking-tight">{runTypes[session.type].title}</h1>
				<Button
					variant="outline"
					size="sm"
					onclick={() => (leaving = true)}
					disabled={session.complete}
				>
					End run
				</Button>
			</div>
			<ol class="flex gap-0.5 sm:gap-1" aria-hidden="true">
				{#each questions, position (position)}
					<li
						class={[
							'h-2 flex-1 rounded-full',
							answers[position]
								? answers[position].correct
									? 'bg-correct'
									: 'bg-failed'
								: position === index
									? 'bg-foreground'
									: 'bg-border'
						]}
					></li>
				{/each}
			</ol>
			<div class="flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm tabular-nums">
				<p>
					<span class="font-medium">Question {index + 1} of {questions.length}</span>
					<span class="text-muted-foreground">· {correct} correct</span>
				</p>
				<p class="text-muted-foreground">
					{formatDuration(time)} of {formatDuration(session.target(answers.length))} target time so far
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
				<span class="font-medium text-foreground">{tools[question.tool].title}</span>
				<span>{question.name}</span>
				<DifficultyBadge difficulty={question.difficulty} />
			</div>
		</div>
		{#key index}
			<SessionQuestion {session} oncomplete={complete} />
		{/key}
	{:else}
		<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<h1 class="text-2xl font-semibold tracking-tight">
				Daily run <GermanTerm term="Tageslauf" />
			</h1>
			<DailyStatus />
		</div>

		<div class="space-y-4">
			{#if session?.interrupted}
				<Card.Root role="alert">
					<Card.Content>
						<h2 class="text-lg font-medium">The run was interrupted</h2>
						<p class="mt-1 max-w-prose font-serif text-lg">
							A run has to be done in one go. Your {session.answers.length}
							{session.answers.length === 1 ? 'answer still counts' : 'answers still count'} for your
							topics and the daily goal. Start again when you have the time.
						</p>
					</Card.Content>
				</Card.Root>
			{:else if session?.closed}
				<RunResult result={session.result} mistakes={session.mistakes} />
			{/if}

			{#if !saved.ready}
				<!-- app.html decides which ones are visible. -->
				<div class="in-[.has-favorite-courses]:hidden">{@render empty()}</div>
				<div
					class="hidden gap-4 in-[.has-favorite-courses]:grid"
					style:grid-template-rows="var(--runs-rows)"
					aria-hidden="true"
				>
					{#each ['daily', ...intensiveRuns] as const as type, index (type)}
						{@const { title, german, description } = runTypes[type]}
						<Card.Root
							class={type === 'daily'
								? 'in-[.has-intensive]:hidden'
								: 'hidden in-[.has-intensive]:flex'}
						>
							<Card.Content class="flex flex-row flex-wrap items-center gap-x-5 gap-y-4">
								<Skeleton class="size-12 shrink-0 rounded-full" />
								<div class="min-w-48 flex-1">
									<p class="text-lg font-medium">
										{title}
										{#if type !== 'daily'}<GermanTerm term={german} />{/if}
									</p>
									<p class="text-muted-foreground">{description}</p>
								</div>
								{#if index < 2}
									<Skeleton class="h-9 w-16" />
								{:else}
									<p class="invisible flex min-h-9 items-center">Comes after the one before</p>
								{/if}
							</Card.Content>
						</Card.Root>
					{/each}
				</div>
			{:else if !shown.length}
				{@render empty()}
			{:else}
				<div class="grid gap-4" {@attach rememberRows('runs')}>
					{#each types as type (type)}
						{@const { title, german, description } = runTypes[type]}
						{@const result = runs.result(today, type)}
						{@const Icon = runIcons[type]}
						<Card.Root role="group" aria-label={title}>
							<Card.Content class="flex flex-row flex-wrap items-center gap-x-5 gap-y-4">
								<span
									class={[
										'grid size-12 shrink-0 place-items-center rounded-full',
										result || type === next
											? 'bg-primary text-primary-foreground'
											: 'bg-muted text-muted-foreground'
									]}
								>
									<Icon class="size-6" aria-hidden="true" />
								</span>
								<div class="min-w-48 flex-1">
									<h2 class="text-lg font-medium">
										{title}
										{#if type !== 'daily'}<GermanTerm term={german} />{/if}
									</h2>
									<p class="text-muted-foreground">{description}</p>
								</div>
								{#if result}
									<p class="flex min-h-9 items-center font-medium tabular-nums">
										{result.correct} of {runLength} correct in {formatDuration(result.time)}
									</p>
								{:else if type === next}
									<Button disabled={loading} onclick={() => start(type)}>
										{#if loading}<LoaderCircleIcon class="animate-spin" />{/if}
										Start
									</Button>
								{:else}
									<p class="flex min-h-9 items-center text-muted-foreground">
										Comes after the one before
									</p>
								{/if}
							</Card.Content>
						</Card.Root>
					{/each}
				</div>
				{#if loadingFailed}
					<p role="alert" class="text-destructive">
						The questions could not be loaded. Check your connection and try again.
					</p>
				{/if}
			{/if}
		</div>

		<h2 class="mt-10 text-lg font-medium">How it works</h2>
		<ul class="mt-2 max-w-prose list-disc space-y-1 pl-5 font-serif text-lg leading-snug">
			<li>
				{runLength} questions from all tools of today’s courses: 90% about topics you haven’t mastered,
				10% about those you have.
			</li>
			<li>One attempt per question. Reading the solutions doesn’t count towards the time.</li>
			<li>
				Do it in one go: the run ends after more than {awayLimit / 1000} seconds away from this tab, or
				a few minutes without any input. Your answers still count, and you can start again.
			</li>
			<li>
				The more you get right, the more stars you earn. If everything is right and within the
				target time, the run is overclocked: all quests of the day earn double stars, and your daily
				ring glows until midnight.
			</li>
			<li>
				In the last days before an exam (two weeks for a written one), there are three runs per day,
				each one harder than the one before.
			</li>
		</ul>
	{/if}
</div>
