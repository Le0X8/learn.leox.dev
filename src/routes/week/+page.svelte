<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import ActivityCalendar from '#lib/components/ActivityCalendar.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import { tierStyles } from '#lib/components/tiers.js';
	import TopicLink from '#lib/components/TopicLink.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { calendar } from '#lib/activity.js';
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
	import { fadingSoon, paceState, promotedIn, reviewedWeek } from '#lib/week.js';
	import { weeks } from '#lib/week.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let today = $state(currentDay());
	let reviewed = $derived(reviewedWeek(today));
	/** Chosen in the calendar. */
	let selected = $state<number>();
	let monday = $derived(selected ?? reviewed);
	/** What comes next only matters there. */
	let isCurrent = $derived(monday >= reviewed);
	let first = $derived(calendar(today)[0].monday);

	$effect(() => {
		if (saved.ready) weeks.see(reviewed);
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
		isCurrent
			? {
					label: 'learning days reached',
					value: learningDays.length
						? `${learningDays.filter(({ day }) => habit.reached(day)).length}/${learningDays.length}`
						: '–'
				}
			: // The learning days may have been others back then.
				{
					label: 'days with practice',
					value: `${[0, 1, 2, 3, 4, 5, 6].filter((offset) => habit.counts[monday + offset]).length}/7`
				},
		{
			label: 'topics mastered',
			// Tiers weren't logged from the start.
			value:
				isCurrent || promoted.length
					? promoted.filter(({ tier }) => tier === 'mastered').length
					: '–'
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

<h1 class="text-2xl font-semibold tracking-tight">
	Weekly review <GermanTerm term="Wochenrückblick" />
</h1>

{#if !saved.ready}
	<Skeleton class="mt-6 h-(--calendar-height,16rem) w-full rounded-xl" />
	<Skeleton class="mt-8 h-9 w-72" />
	<Skeleton class="mt-4 h-(--week-height,32rem) w-full rounded-xl" />
{:else}
	<div class="mt-6" {@attach rememberHeight('calendar')}>
		<Card.Root role="region" aria-label="Activity">
			<Card.Content>
				<ActivityCalendar
					{today}
					selected={monday}
					onselect={(chosen: number) => (selected = chosen)}
				/>
			</Card.Content>
		</Card.Root>
	</div>

	<div class="mt-8 flex items-center justify-between gap-x-4">
		<p class="font-medium sm:text-lg" aria-live="polite">{date(monday)} to {date(monday + 6)}</p>
		<div class="flex shrink-0 gap-2">
			<Button
				variant="outline"
				size="icon"
				aria-label="Week before"
				disabled={monday <= first}
				onclick={() => (selected = monday - 7)}
			>
				<ChevronLeftIcon />
			</Button>
			<Button
				variant="outline"
				size="icon"
				aria-label="Week after"
				disabled={monday + 7 > today}
				onclick={() => (selected = monday + 7)}
			>
				<ChevronRightIcon />
			</Button>
		</div>
	</div>

	<div class="mt-4 space-y-4" {@attach rememberHeight('week')}>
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

		{#each isCurrent ? paces : [] as { course, daysLeft, pace, average, state } (course.slug)}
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
			<Card.Content class={['grid gap-x-12 gap-y-8', isCurrent && 'md:grid-cols-2']}>
				<section aria-labelledby="promoted" class="min-w-0">
					<h2 id="promoted" class="text-base font-medium">Learned this week</h2>
					{#if promoted.length}
						<ul class="mt-3 space-y-2">
							{#each promoted.slice(0, shownTopics) as { tool, kind, name, difficulty, tier } (tool + kind + difficulty)}
								{@const { Icon, color, label } = tierStyles[tier]}
								<li class="flex items-center gap-x-2">
									<Icon class={['size-4 shrink-0', color]} aria-hidden="true" />
									<TopicLink {tool} {kind} {name} {difficulty} />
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
				{#if isCurrent}
					<section aria-labelledby="fading" class="min-w-0">
						<h2 id="fading" class="text-base font-medium">About to fade</h2>
						{#if fading.length}
							<ul class="mt-3 space-y-2">
								{#each fading.slice(0, shownTopics) as { tool, kind, name, difficulty, tier, lastDay } (tool + kind + difficulty)}
									{@const { Icon, color } = tierStyles[tier]}
									<li class="flex items-center gap-x-2">
										<Icon class={['size-4 shrink-0', color]} aria-label={tier} />
										<TopicLink {tool} {kind} {name} {difficulty} />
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
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
{/if}
