<!--
	@component
	Days and learning days until the exam, and how much to do on each of them to master everything
	by the day before. Only shown for bookmarked courses with an upcoming exam; app.html reserves
	the space for the skeleton.
-->
<script lang="ts">
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { Course } from '#lib/catalog/index.js';
	import type { CourseProgress } from '#lib/course-progress.js';
	import { daysForMastery } from '#lib/mastery.js';
	import { suggestPace } from '#lib/pacing.js';
	import { currentDay, formatDay, formatLongDay, planDays, toGermanDate } from '#lib/planner.js';
	import { lastDays, noAttempts, totalAttempts } from '#lib/practice.js';
	import { schedule } from '#lib/schedule.svelte.js';

	let { course, progress }: { course: Course; progress?: CourseProgress } = $props();

	let today = $state(currentDay());
	let exam = $derived(schedule.current.exams.find((exam) => exam.course === course.slug)?.day);
	let daysLeft = $derived(exam === undefined ? -1 : exam - today);

	/** From today to the day before the exam. */
	let learningDays = $derived(
		planDays(schedule.current, today, Math.max(0, daysLeft))
			.filter(({ courses }) => courses.includes(course.slug))
			.map(({ day }) => day)
	);
	let isLearningDay = $derived(learningDays[0] === today);
	let attempts = $derived(progress && isLearningDay ? lastDays(progress.days, 1)[0] : noAttempts);
	let pace = $derived(
		progress && exam !== undefined
			? suggestPace(progress.remaining, learningDays, exam - 1, attempts)
			: undefined
	);

	const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
</script>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

{#snippet countdown(count: number, label: string, note?: string)}
	<div>
		<p class="text-5xl leading-none font-semibold tracking-tight tabular-nums">{count}</p>
		<p class="mt-2 font-medium">{label}</p>
		{#if note}<p class="text-muted-foreground">{note}</p>{/if}
	</div>
{/snippet}

{#if !progress}
	<Card.Root class="hidden in-[.has-exam]:flex" aria-hidden="true">
		<Card.Content class="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-10">
			{#each { length: 2 }, index (index)}
				<div class="h-24">
					<Skeleton class="h-12 w-20" />
					<Skeleton class="mt-2 h-5 w-28" />
				</div>
			{/each}
			<div class="col-span-2 h-35 space-y-2 md:h-30">
				<Skeleton class="h-5 w-32" />
				<Skeleton class="h-7 w-56" />
				<Skeleton class="h-5 w-full" />
			</div>
		</Card.Content>
	</Card.Root>
{:else if exam !== undefined && daysLeft >= 0}
	<Card.Root role="region" aria-label="Exam countdown">
		<Card.Content class="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-10">
			{@render countdown(
				daysLeft,
				`${daysLeft === 1 ? 'day' : 'days'} until the exam`,
				`${formatDay(exam, { weekday: 'short' })}, ${toGermanDate(schedule.exam(course.slug)!)}`
			)}
			{@render countdown(
				learningDays.length,
				`${learningDays.length === 1 ? 'learning day' : 'learning days'} left`,
				isLearningDay ? 'including today' : undefined
			)}
			<div class="col-span-2">
				<h2 class="font-medium">
					Suggested pace <GermanTerm term="Lerntempo" />
				</h2>
				{#if !pace}
					<p class="mt-1 text-xl font-semibold">Good luck today!</p>
				{:else}
					<p class="mt-1 text-xl font-semibold">
						{#if pace.topics}
							{plural(pace.topics, 'topic')} per learning day
						{:else}
							Everything is mastered
						{/if}
					</p>
					<p class="mt-1 text-muted-foreground">
						{#if pace.exercises}
							At least {plural(pace.exercises, 'exercise')} a day, with repetitions.
							{#if pace.reachable}
								This way, everything is mastered the day before the exam.
							{:else}
								Mastering a topic takes {daysForMastery} days, so aim for solid.
							{/if}
						{:else}
							Nothing has to be repeated before the exam.
						{/if}
					</p>
					{#if isLearningDay && pace.exercises}
						<p class="mt-1 tabular-nums">
							Today: {totalAttempts(attempts)} of {plural(pace.exercises, 'exercise')} done
						</p>
					{:else if !isLearningDay}
						<p class="mt-1">Next learning day: {formatLongDay(learningDays[0])}</p>
					{/if}
				{/if}
			</div>
		</Card.Content>
	</Card.Root>
{/if}
