<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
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
	import { daysForMastery } from '#lib/mastery.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay, formatDay, parseDay, weekday } from '#lib/planner.js';
	import { totalAttempts } from '#lib/practice.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { fadingSoon, paceState, promotedIn, reviewedWeek } from '#lib/week.js';
	import { countsOfWeek, learningDaysOfWeek, weekStats } from '#lib/week-stats.js';
	import { weeks } from '#lib/week.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let today = $state(currentDay());
	let reviewed = $derived(reviewedWeek(today));
	/** The calendar on the home page links to its weeks: `?week=<a day of it>`. */
	let selected = $state<number>();
	let monday = $derived(selected ?? reviewed);
	/** What comes next only matters there. */
	let isCurrent = $derived(monday >= reviewed);
	let first = $derived(calendar(today)[0].monday);

	// Not in the prerendered page, which is the same for every week.
	onMount(() => {
		const day = parseDay(page.url.searchParams.get('week') ?? '');
		if (day !== undefined && day >= first && day <= today) selected = day - weekday(day);
	});
	$effect(() => {
		if (saved.ready) weeks.see(reviewed);
	});

	const shownTopics = 6;

	let bookmarked = $derived(data.summaries.filter(({ course }) => favorites.has(course.slug)));
	let summaries = $derived(
		bookmarked.flatMap(({ tools }) =>
			tools.map(({ tool, summarize }) => ({ tool, ...summarize() }))
		)
	);

	let learningDays = $derived(learningDaysOfWeek(monday, today));
	let stats = $derived(weekStats(data.summaries, monday, today));
	let promoted = $derived(promotedIn(weeks.promotions, monday));
	let fading = $derived(
		fadingSoon(
			summaries.flatMap(({ tool, topics }) => topics.map((topic) => ({ tool, ...topic }))),
			today
		)
	);

	let paces = $derived(
		bookmarked.flatMap((entry) => {
			const { course } = entry;
			const progress = courseProgress(entry);
			const plan = examPace(course.slug, progress, today);
			if (!plan) return [];
			const days = learningDays.filter(({ courses }) => courses.includes(course.slug)).length;
			const done = totalAttempts(countsOfWeek(progress.days, monday));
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
	<Skeleton class="mt-4 h-9 w-72" />
	<Skeleton class="mt-4 h-(--week-height,24rem) w-full rounded-xl" />
{:else}
	<div class="mt-4 flex items-center justify-between gap-x-4">
		<p class="text-muted-foreground" aria-live="polite">{date(monday)} to {date(monday + 6)}</p>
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

	<div class="mt-4" {@attach rememberHeight('week')}>
		<Card.Root>
			<Card.Content>
				<section aria-label="Numbers">
					<dl class="grid grid-cols-2 gap-x-8 gap-y-3 md:grid-cols-4">
						{#each stats as { label, value } (label)}
							<div>
								<dt class="text-muted-foreground">{label}</dt>
								<dd class="text-xl font-semibold tabular-nums">{value}</dd>
							</div>
						{/each}
					</dl>
				</section>
			</Card.Content>
			{#each isCurrent ? paces : [] as { course, daysLeft, pace, average, state } (course.slug)}
				<hr class="mx-(--card-spacing)" />
				<Card.Content>
					<section aria-label="Pace for {course.short}" class="flex gap-x-3">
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
					</section>
				</Card.Content>
			{/each}

			<hr class="mx-(--card-spacing)" />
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
