<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import { resolve } from '$app/paths';
	import { coursesLinking, tools, type ToolSlug } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import { tierStyles } from '#lib/components/tiers.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { courseProgress } from '#lib/course-progress.js';
	import { examPace } from '#lib/daily.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { daysForMastery } from '#lib/mastery.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay, formatDay, parseDay, planDays } from '#lib/planner.js';
	import { accuracy, sumCounts, sumDays, totalAttempts, type Days } from '#lib/practice.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { schedule } from '#lib/schedule.svelte.js';
	import type { Difficulty } from '#lib/trainer/exercise.js';
	import { fadingSoon, paceState, promotedIn, reviewedWeek } from '#lib/week.js';
	import { weeks } from '#lib/week.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let today = $state(currentDay());
	let monday = $derived(reviewedWeek(today));

	$effect(() => {
		if (saved.ready) weeks.see(monday);
	});

	const shownTopics = 6;

	/** Counts of the reviewed week. */
	const ofWeek = (days: Days) =>
		sumCounts(
			Object.entries(days)
				.filter(([key]) => {
					const day = parseDay(key)!;
					return day >= monday && day < monday + 7;
				})
				.map(([, counts]) => counts)
		);

	let bookmarked = $derived(data.summaries.filter(({ course }) => favorites.has(course.slug)));
	let summaries = $derived(
		bookmarked.flatMap(({ tools }) =>
			tools.map(({ tool, summarize }) => ({ tool, ...summarize() }))
		)
	);

	let exercises = $derived(habit.total(monday, 7));
	let before = $derived(habit.total(monday - 7, 7));
	/** Until today, as the rest of the week isn't over. */
	let learningDays = $derived(
		planDays(schedule.current, monday, Math.min(7, today - monday + 1)).filter(
			({ courses, exams }) => courses.length && !exams.length
		)
	);
	let promoted = $derived(promotedIn(weeks.promotions, monday));
	let fading = $derived(
		fadingSoon(
			summaries.flatMap(({ tool, topics }) => topics.map((topic) => ({ tool, ...topic }))),
			today
		)
	);
	let counts = $derived(ofWeek(sumDays(summaries.map(({ days }) => days))));

	let metrics = $derived([
		{
			label: 'exercises',
			value: exercises,
			note: before ? `${before} the week before` : undefined
		},
		{ label: 'correct at first try', value: totalAttempts(counts) ? accuracy(counts) : '–' },
		{
			label: 'learning days reached',
			value: learningDays.length
				? `${learningDays.filter(({ day }) => habit.reached(day)).length}/${learningDays.length}`
				: '–'
		},
		{
			label: 'topics mastered',
			value: promoted.filter(({ tier }) => tier === 'mastered').length
		}
	]);

	let paces = $derived(
		bookmarked.flatMap((entry) => {
			const { course } = entry;
			const progress = courseProgress(entry);
			const plan = examPace(course.slug, progress, today);
			if (!plan) return [];
			const days = learningDays.filter(({ courses }) => courses.includes(course.slug)).length;
			const done = totalAttempts(ofWeek(progress.days));
			return [
				{
					course,
					...plan,
					average: days ? Math.round(done / days) : 0,
					state: plan.pace && paceState(done, days, plan.pace)
				}
			];
		})
	);

	const date = (day: number) =>
		`${formatDay(day, { day: '2-digit' })}. ${formatDay(day, { month: 'long' })}`;
	function whenFading(lastDay: number) {
		const days = lastDay - today;
		return days === 0 ? 'fades after today' : days === 1 ? '1 day left' : `${days} days left`;
	}
</script>

<svelte:head>
	<title>Weekly review · zufaulzumlernen</title>
</svelte:head>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

{#snippet topic(tool: ToolSlug, name: string, difficulty: Difficulty)}
	<a
		href={resolve('/[course]/[tool]', { course: coursesLinking(tool)[0].slug, tool })}
		title={tools[tool].title}
		class="truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
	>
		{name}
	</a>
	<DifficultyBadge {difficulty} />
{/snippet}

<h1 class="text-2xl font-semibold tracking-tight">
	Weekly review <GermanTerm term="Wochenrückblick" />
</h1>

{#if !saved.ready}
	<Skeleton class="mt-1 h-6 w-64" />
	<Skeleton class="mt-6 h-(--week-height,32rem) w-full rounded-xl" />
{:else}
	<p class="mt-1 text-muted-foreground">{date(monday)} to {date(monday + 6)}</p>

	<div class="mt-6 space-y-4" {@attach rememberHeight('week')}>
		<Card.Root role="region" aria-label="Numbers">
			<Card.Content>
				<dl class="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
					{#each metrics as { label, value, note } (label)}
						<div class="flex flex-col">
							<dt class="order-last mt-1 text-muted-foreground">
								{label}
								{#if note}<span class="block">{note}</span>{/if}
							</dt>
							<dd class="text-4xl leading-none font-semibold tabular-nums">{value}</dd>
						</div>
					{/each}
				</dl>
			</Card.Content>
		</Card.Root>

		{#each paces as { course, daysLeft, pace, average, state } (course.slug)}
			<Card.Root role="region" aria-label="Pace for {course.short}">
				<Card.Content class="flex flex-row gap-x-3">
					{#if state === 'ahead'}
						<CircleCheckIcon class="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
					{:else}
						<TriangleAlertIcon
							class="mt-0.5 size-5 shrink-0 text-muted-foreground"
							aria-hidden="true"
						/>
					{/if}
					<div class="min-w-0">
						<h2 class="text-base font-medium">
							{#if daysLeft === 0}
								The {course.short} exam is today, good luck!
							{:else if !pace}
								{course.short}: no learning days left before the exam
							{:else if state === 'ahead'}
								You are on pace for {course.short}
							{:else if state === 'unreachable'}
								{course.short}: not everything can be mastered in time
							{:else if state === 'behind'}
								You are behind your pace for {course.short}
							{:else}
								{course.short}: no learning days in this week
							{/if}
						</h2>
						{#if pace && daysLeft > 0}
							<p class="mt-1 max-w-prose font-serif text-lg leading-snug text-muted-foreground">
								{daysLeft}
								{daysLeft === 1 ? 'day' : 'days'} until the exam. From now on, it takes about
								{pace.exercises} exercises per learning day{state === 'unknown'
									? '.'
									: `, and you averaged ${average}.`}
								{#if state === 'unreachable'}
									Mastering a topic takes {daysForMastery} days, so aim for solid.
								{/if}
							</p>
						{/if}
					</div>
				</Card.Content>
			</Card.Root>
		{/each}

		<Card.Root>
			<Card.Content class="grid gap-x-12 gap-y-8 md:grid-cols-2">
				<section aria-labelledby="promoted" class="min-w-0">
					<h2 id="promoted" class="text-base font-medium">Learned this week</h2>
					{#if promoted.length}
						<ul class="mt-3 space-y-2">
							{#each promoted.slice(0, shownTopics) as { tool, kind, name, difficulty, tier } (tool + kind + difficulty)}
								{@const { Icon, color, label } = tierStyles[tier]}
								<li class="flex items-center gap-x-2">
									<Icon class={['size-4 shrink-0', color]} aria-hidden="true" />
									{@render topic(tool, name, difficulty)}
									<span class="ml-auto shrink-0 pl-2 text-muted-foreground">{label}</span>
								</li>
							{/each}
						</ul>
						{#if promoted.length > shownTopics}
							<p class="mt-2 text-muted-foreground">and {promoted.length - shownTopics} more</p>
						{/if}
					{:else}
						<p class="mt-1 text-muted-foreground">
							Topics show up here when they become solid or mastered.
						</p>
					{/if}
				</section>
				<section aria-labelledby="fading" class="min-w-0">
					<h2 id="fading" class="text-base font-medium">About to fade</h2>
					{#if fading.length}
						<ul class="mt-3 space-y-2">
							{#each fading.slice(0, shownTopics) as { tool, kind, name, difficulty, tier, lastDay } (tool + kind + difficulty)}
								{@const { Icon, color } = tierStyles[tier]}
								<li class="flex items-center gap-x-2">
									<Icon class={['size-4 shrink-0', color]} aria-label={tier} />
									{@render topic(tool, name, difficulty)}
									<span class="ml-auto shrink-0 pl-2 text-muted-foreground tabular-nums">
										{whenFading(lastDay!)}
									</span>
								</li>
							{/each}
						</ul>
						{#if fading.length > shownTopics}
							<p class="mt-2 text-muted-foreground">and {fading.length - shownTopics} more</p>
						{/if}
					{:else}
						<p class="mt-1 text-muted-foreground">
							No solid or mastered topic loses its tier within the next week.
						</p>
					{/if}
				</section>
			</Card.Content>
		</Card.Root>
	</div>
{/if}
