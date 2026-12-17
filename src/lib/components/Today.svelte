<!--
	@component
	The courses planned for today with their progress, and the plan for this week, or four weeks.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CheckIcon from '@lucide/svelte/icons/check';
	import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
	import SnowflakeIcon from '@lucide/svelte/icons/snowflake';
	import { capitalizedExam, courses as allCourses } from '#lib/catalog/index.js';
	import DailyCard from '#lib/components/DailyCard.svelte';
	import RandomToolButton from '#lib/components/RandomToolButton.svelte';
	import ReviewButton from '#lib/components/ReviewButton.svelte';
	import RunButton from '#lib/components/RunButton.svelte';
	import TodayCourse from '#lib/components/TodayCourse.svelte';
	import WeekButton from '#lib/components/WeekButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { CourseSummaries } from '#lib/course-progress.js';
	import { dailyGoal, quests, todaysCourses } from '#lib/daily.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { dueOn } from '#lib/mistakes.js';
	import { reviewable } from '#lib/mistakes.svelte.js';
	import { currentDay, formatDay, formatLongDay, planDays, weekday } from '#lib/planner.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { runsOn } from '#lib/runs.js';
	import { isReviewDay } from '#lib/week.js';
	import { schedule } from '#lib/schedule.svelte.js';

	/** Of the bookmarked courses; others are never suggested. */
	let { summaries }: { summaries: CourseSummaries[] } = $props();

	let today = $state(currentDay());
	let { plan, fallback, shown } = $derived(todaysCourses(summaries, today));
	quests.ensure(
		untrack(() => shown),
		untrack(() => today)
	);

	/** The current week, or also the three after it. Weeks always start on Monday. */
	let expanded = $state(false);
	let monday = $derived(today - weekday(today));
	let days = $derived(planDays(schedule.current, monday, expanded ? 28 : 7));

	/** Tools of today's courses with topics that aren't mastered. */
	let openTools = $derived(
		shown.flatMap(({ course, progress }) =>
			progress.open.map(({ tool }) => ({ course: course.slug, tool }))
		)
	);

	let hasSchedule = $derived(
		schedule.current.exams.some(({ day }) => day >= today) ||
			schedule.current.weekdays.some((courses) => courses.length > 0)
	);

	const shortName = (slug: string) => allCourses.find((course) => course.slug === slug)?.short;

	function examText(slug: string) {
		const exam = schedule.current.exams.find(({ course }) => course === slug);
		const left = exam ? exam.day - today : -1;
		if (left < 0) return undefined;
		const name = capitalizedExam(slug);
		if (left === 0) return `${name} today, good luck!`;
		return left === 1 ? `${name} tomorrow` : `${name} in ${left} days`;
	}

	function reason(slug: string) {
		const exam = examText(slug);
		if (fallback) {
			const weak = fallback.progress.weak > 0;
			const why = weak ? 'you struggle with this the most' : 'this has the most left to master';
			return `Nothing planned: ${why}`;
		}
		if (plan.intensive) return exam ?? `${capitalizedExam(slug)} training`;
		return ['Learning day', exam].filter(Boolean).join(' · ');
	}
</script>

<!-- The page may stay open overnight. -->
<svelte:document
	onvisibilitychange={() => {
		today = currentDay();
		quests.ensure(shown, today);
	}}
/>

{#if shown.length}
	<section aria-labelledby="today">
		<!-- On phones, the date has a line of its own below the buttons. -->
		<div class="mb-4 flex flex-wrap items-center justify-between gap-x-4">
			<div class="gap-x-3 max-sm:contents sm:flex sm:items-baseline">
				<h2 id="today" class="text-2xl font-semibold tracking-tight">Today</h2>
				<p class="text-muted-foreground max-sm:order-last max-sm:w-full">{formatLongDay(today)}</p>
			</div>
			<div class="flex shrink-0 items-center gap-2">
				{#if isReviewDay(today) && habit.hasPractice}<WeekButton {today} />{/if}
				<ReviewButton due={dueOn(reviewable(summaries), today).length} />
				<RunButton {today} types={runsOn(plan)} />
				<RandomToolButton tools={openTools} />
			</div>
		</div>

		<Card.Root class="ring-2 ring-primary ring-inset">
			<DailyCard {today} goal={dailyGoal(shown, today)} {hasSchedule} />
			{#each shown as { course, progress } (course.slug)}
				<hr class="mx-(--card-spacing)" />
				<TodayCourse {course} {progress} reason={reason(course.slug)} />
			{/each}
		</Card.Root>

		{#if hasSchedule}
			<div
				{@attach rememberHeight('days')}
				class="mt-4 grid grid-cols-[repeat(7,minmax(0,1fr))_auto] gap-1 text-center text-sm sm:gap-2"
			>
				{#each days.slice(0, 7) as { day } (day)}
					<span
						aria-hidden="true"
						class={['text-xs', day === today ? 'text-primary' : 'text-muted-foreground']}
					>
						{formatDay(day, { weekday: 'short' })}
					</span>
				{/each}
				<!-- Next to the current week, also when there are more. -->
				<Button
					variant="outline"
					size="icon"
					class="col-start-8 row-start-2 h-auto"
					aria-label="Show the next weeks"
					title={expanded ? 'Only show this week' : 'Show the next weeks'}
					aria-expanded={expanded}
					aria-controls="planned-days"
					onclick={() => (expanded = !expanded)}
				>
					<CalendarDaysIcon />
				</Button>
				<ol id="planned-days" role="list" aria-label="Planned days" class="contents">
					{#each days as { day, courses, exams } (day)}
						{@const outcome = day <= today ? habit.outcome(day) : undefined}
						<li
							aria-current={day === today ? 'date' : undefined}
							class={[
								'group relative flex min-h-9 flex-wrap content-center items-center justify-center gap-x-1.5 rounded-md border px-1 py-1.5',
								weekday(day) === 0 && 'col-start-1',
								day < today && 'text-muted-foreground'
							]}
						>
							<span
								class="w-full text-muted-foreground group-aria-[current=date]:font-medium group-aria-[current=date]:text-primary lg:w-auto"
							>
								<span class="sr-only">{formatDay(day, { weekday: 'long' })}</span>
								{formatDay(
									day,
									formatDay(day, { day: 'numeric' }) === '1'
										? { day: 'numeric', month: 'short' }
										: { day: 'numeric' }
								)}
							</span>
							{#each courses as slug (slug)}
								<span
									class="flex flex-wrap items-center justify-center gap-x-1 group-aria-[current=date]:font-bold"
								>
									{shortName(slug)}
									{#if exams.includes(slug)}
										<GraduationCapIcon class="size-4 shrink-0 text-primary" aria-label="Exam" />
									{/if}
								</span>
							{:else}
								<span class="text-muted-foreground" aria-label="Nothing planned">–</span>
							{/each}
							{#if outcome}
								<span
									class="absolute -top-1.5 -right-1 rounded-full bg-background p-0.5 text-primary"
									title={outcome === 'reached'
										? 'Minimum goal reached'
										: 'Missed, saved by a freeze'}
								>
									{#if outcome === 'reached'}
										<CheckIcon class="size-3.5" aria-label="Minimum goal reached" />
									{:else}
										<SnowflakeIcon class="size-3.5" aria-label="Missed, saved by a freeze" />
									{/if}
								</span>
							{/if}
						</li>
					{/each}
				</ol>
			</div>
		{:else}
			<p class="mt-4 text-sm text-muted-foreground" {@attach rememberHeight('days')}>
				Open a course to choose its learning days and exam date.
			</p>
		{/if}
	</section>
{/if}
