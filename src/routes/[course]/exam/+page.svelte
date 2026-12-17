<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import { resolve } from '$app/paths';
	import { loadComponents } from '#lib/catalog/index.js';
	import { celebrate } from '#lib/components/celebrate.js';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import DailyStatus from '#lib/components/DailyStatus.svelte';
	import ExamPaper from '#lib/components/ExamPaper.svelte';
	import ExamResult from '#lib/components/ExamResult.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { deadline, examMinutes, examPoints, gradeOf, isAnswered, planExam } from '#lib/exam.js';
	import { exams } from '#lib/exams.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { formatLongDay } from '#lib/planner.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { formatDuration } from '#lib/stopwatch.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let { course } = $derived(data);

	let paper = $derived(saved.ready ? exams.paper(course.slug) : undefined);
	let running = $derived(paper !== undefined && !paper.earned);
	let results = $derived(saved.ready ? exams.results(course.slug).toReversed() : []);

	/** Stays the same while answers change the paper. */
	let startedAt = $derived(paper?.startedAt);
	let attempts = $state(0);
	let components = $derived.by(() => {
		void attempts;
		if (startedAt === undefined) return undefined;
		return loadComponents(untrack(() => paper!.questions.map(({ tool }) => tool)));
	});

	let now = $state(Date.now());
	let left = $derived(paper ? Math.max(0, deadline(paper) - now) : 0);
	const almostOver = 5 * 60_000;
	let unanswered = $derived(paper?.answers.filter((answers) => !isAnswered(answers)).length ?? 0);

	let handingIn = $state(false);
	let failed = $state(false);
	let asking = $state(false);

	async function handIn() {
		if (handingIn) return;
		handingIn = true;
		failed = false;
		asking = false;
		try {
			celebrate(await exams.handIn(course.slug));
			scrollTo(0, 0);
		} catch {
			failed = true;
		}
		handingIn = false;
	}

	$effect(() => {
		if (!running) return;
		const tick = () => {
			now = Date.now();
			// Also if the time ran out while the page was closed.
			if (left === 0 && !failed) void handIn();
		};
		untrack(tick);
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	});

	function start() {
		exams.start(
			course.slug,
			planExam(
				course,
				data.tools.map(({ tool, summarize }) => ({ tool, ...summarize() }))
			)
		);
	}
</script>

<svelte:head>
	<title>Mock exam · {course.short}</title>
</svelte:head>

{#snippet questions()}
	{#if paper && components}
		{#await components}
			<Skeleton class="h-96 w-full rounded-xl" />
		{:then components}
			<ExamPaper {course} {paper} {components} />
		{:catch}
			<p role="alert" class="text-destructive">
				The questions could not be loaded. Check your connection and try again.
			</p>
			<Button variant="outline" class="mt-3" onclick={() => attempts++}>Try again</Button>
		{/await}
	{/if}
{/snippet}

<a
	href={resolve('/[course]', { course: course.slug })}
	aria-label="Back to {course.title}"
	class="mb-4 flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
>
	<ArrowLeftIcon class="size-4 shrink-0" aria-hidden="true" />
	<span lang="de">{course.title}</span>
</a>
<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
	<h1 class="text-2xl font-semibold tracking-tight">
		Mock exam <GermanTerm term="Probeklausur" />
	</h1>
	<DailyStatus />
</div>

<!-- At least as tall as the screen, so that the footer doesn't jump between questions. -->
<div class="min-h-svh">
	{#if !saved.ready}
		<Skeleton class="h-(--exam-page-height,16rem) w-full rounded-xl" />
	{:else if paper && running}
		<div
			class="sticky top-0 z-10 -mx-1 mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b bg-background px-1 py-3"
		>
			<p
				role="timer"
				class={[
					'flex items-center gap-2 text-xl font-semibold tabular-nums',
					left < almostOver && 'text-destructive'
				]}
			>
				<ClockIcon class="size-5" aria-hidden="true" />
				{formatDuration(left)} <span class="text-base font-normal">left</span>
			</p>
			<div class="flex items-center gap-x-4">
				<p class="text-sm text-muted-foreground tabular-nums">
					{paper.questions.length - unanswered} of {paper.questions.length} answered
				</p>
				<Button disabled={handingIn} onclick={() => (asking = true)}>
					{#if handingIn}<LoaderCircleIcon class="animate-spin" />{/if}
					Hand in
				</Button>
			</div>
		</div>
		{#if failed}
			<p role="alert" class="mb-4 text-destructive">
				It could not be handed in. Your answers are saved: check your connection and try again.
			</p>
		{/if}
		{@render questions()}
	{:else}
		<div class="space-y-8" {@attach rememberHeight('exam-page')}>
			{#if paper}<ExamResult {course} {paper} />{/if}
			<Card.Root>
				<Card.Content class="flex flex-row flex-wrap items-start justify-between gap-x-8 gap-y-4">
					<div class="min-w-0 flex-1 basis-72">
						<h2 class="text-lg font-medium">{paper ? 'Write another one' : 'How it works'}</h2>
						<ul
							class="mt-2 max-w-prose list-disc space-y-1 pl-5 font-serif text-lg leading-snug text-muted-foreground"
						>
							<li>
								{examMinutes} minutes for {examPoints} points, with questions from all tools of this course.
								One point is about one minute of work.
							</li>
							<li>Answer in any order. Solutions are only shown after you hand it in.</li>
							<li>
								Everything is saved, but the clock doesn’t stop, not even if you close the page.
								When the time is up, the exam is handed in.
							</li>
							<li>
								Partly correct answers earn some of the points. Empty ones don’t hurt your topics.
							</li>
						</ul>
					</div>
					<Button onclick={start}>{paper ? 'Start a new exam' : 'Start the exam'}</Button>
				</Card.Content>
			</Card.Root>

			{#if results.length}
				<section>
					<h2 class="text-lg font-medium">Your exams</h2>
					<ul class="mt-3 divide-y rounded-xl border bg-card px-4 text-sm tabular-nums">
						{#each results as { day, points, total, time }, index (index)}
							<li class="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
								<span class="w-8 text-base font-semibold">{gradeOf(points, total)}</span>
								<span class="flex-1 basis-48">{formatLongDay(day)}</span>
								<span class="text-muted-foreground">
									{points} of {total} points in {Math.max(1, Math.round(time / 60_000))} min
								</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>
		{#if paper}
			<section class="mt-10">
				<h2 class="mb-4 text-xl font-semibold tracking-tight">Solutions</h2>
				{@render questions()}
			</section>
		{/if}
	{/if}
</div>

<ConfirmDialog
	bind:open={asking}
	title="Hand in the exam?"
	description={unanswered
		? `${unanswered} ${unanswered === 1 ? 'question has' : 'questions have'} no answer yet. You can't change anything afterwards.`
		: "You can't change anything afterwards."}
	action="Hand in"
	onconfirm={handIn}
/>
