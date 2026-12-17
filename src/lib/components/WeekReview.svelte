<!--
	@component
	Details of a week, as parts of a card: the pace for the exams, what was learned, and what is about to fade.
-->
<script lang="ts">
	import { examName } from '#lib/catalog/index.js';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import { tierStyles } from '#lib/components/tiers.js';
	import TopicLink from '#lib/components/TopicLink.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { courseProgress, type CourseSummaries } from '#lib/course-progress.js';
	import { examPace } from '#lib/daily.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { daysForMastery } from '#lib/mastery.js';
	import { totalAttempts } from '#lib/practice.js';
	import { fadingSoon, paceState, promotedIn, reviewedWeek } from '#lib/week.js';
	import { countsOfWeek, learningDaysOfWeek } from '#lib/week-stats.js';
	import { weeks } from '#lib/week.svelte.js';

	interface Props {
		summaries: CourseSummaries[];
		monday: number;
		today: number;
	}

	let { summaries: all, monday, today }: Props = $props();

	/** What comes next only matters there. */
	let isCurrent = $derived(monday >= reviewedWeek(today));

	const shownTopics = 6;

	let bookmarked = $derived(all.filter(({ course }) => favorites.has(course.slug)));
	let summaries = $derived(
		bookmarked.flatMap(({ tools }) =>
			tools.map(({ tool, summarize }) => ({ tool, ...summarize() }))
		)
	);

	let learningDays = $derived(learningDaysOfWeek(monday, today));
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

	function whenFading(lastDay: number) {
		const days = lastDay - today;
		return days === 0 ? 'fades after today' : days === 1 ? '1 day left' : `${days} days left`;
	}
</script>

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
				<h3 class="text-base font-medium">
					{#if daysLeft === 0}
						The {course.short} {examName(course)} is today, good luck!
					{:else if !pace}
						{course.short}: no learning days left before the {examName(course)}
					{:else if state === 'ahead'}
						You are on pace for {course.short}
					{:else if state === 'unreachable'}
						{course.short}: not everything can be mastered in time
					{:else if state === 'behind'}
						You are behind your pace for {course.short}
					{:else}
						{course.short}: no learning days in this week
					{/if}
				</h3>
				{#if pace && daysLeft > 0}
					<p class="mt-1 max-w-prose font-serif text-lg leading-snug text-muted-foreground">
						{daysLeft}
						{daysLeft === 1 ? 'day' : 'days'} until the {examName(course)}. From now on, it takes
						about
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
		<h3 id="promoted" class="text-base font-medium">Learned this week</h3>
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
			<h3 id="fading" class="text-base font-medium">About to fade</h3>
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
