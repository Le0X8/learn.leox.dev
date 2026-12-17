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
	import { examName, type Course } from '#lib/catalog/index.js';
	import type { CourseProgress } from '#lib/course-progress.js';
	import { examPace } from '#lib/daily.svelte.js';
	import { daysForMastery } from '#lib/mastery.js';
	import { currentDay, formatDay, formatLongDay, toGermanDate } from '#lib/planner.js';
	import { totalAttempts } from '#lib/practice.js';
	import { rememberHeight, rememberRows } from '#lib/reserved-height.js';
	import { schedule } from '#lib/schedule.svelte.js';

	let { course, progress }: { course: Course; progress?: CourseProgress } = $props();

	let today = $state(currentDay());
	let name = $derived(examName(course));
	let goal = $derived(course.presentation ? 'solid' : 'mastered');
	let plan = $derived(examPace(course.slug, progress, today));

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
	<Card.Root class="hidden h-(--exam-height) in-[.has-exam]:flex" aria-hidden="true">
		<Card.Content
			class="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-10"
			style="grid-template-rows: var(--countdown-rows)"
		>
			<!-- Invisible text wraps like the one it stands for. -->
			{#each [[`days until the ${name}`, 'Mon, 08.02.2027'], ['learning days left', 'including today']] as [label, note] (label)}
				<div>
					<Skeleton class="h-12 w-20" />
					<div class="mt-2 w-fit animate-pulse rounded-md bg-muted">
						<p class="invisible font-medium">{label}</p>
						<p class="invisible">{note}</p>
					</div>
				</div>
			{/each}
			<div class="col-span-2">
				<p class="font-medium">Suggested pace <GermanTerm term="Lerntempo" /></p>
				<div class="mt-1 animate-pulse rounded-md bg-muted *:invisible">
					<p class="text-xl font-semibold">2 topics per learning day</p>
					<p class="mt-1">
						At least 40 exercises a day, with repetitions. This way, everything is {goal} the day before
						the {name}.
					</p>
					<p class="mt-1">Today: 10 of 40 exercises done</p>
				</div>
			</div>
		</Card.Content>
	</Card.Root>
{:else if plan}
	{@const { exam, daysLeft, learningDays, isLearningDay, attempts, pace } = plan}
	<Card.Root role="region" aria-label="Exam countdown" {@attach rememberHeight('exam')}>
		<Card.Content
			class="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-10"
			{@attach rememberRows('countdown')}
		>
			{@render countdown(
				daysLeft,
				`${daysLeft === 1 ? 'day' : 'days'} until the ${name}`,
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
							Everything is {goal}
						{/if}
					</p>
					<p class="mt-1 text-muted-foreground">
						{#if pace.exercises}
							At least {plural(pace.exercises, 'exercise')} a day, with repetitions.
							{#if pace.reachable}
								This way, everything is {goal} the day before the {name}.
							{:else}
								Mastering a topic takes {daysForMastery} days, so aim for solid.
							{/if}
						{:else}
							Nothing has to be repeated before the {name}.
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
