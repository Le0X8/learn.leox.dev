<!--
	@component
	The courses planned for today with their progress, and the plan for this week, or four weeks.
-->
<script lang="ts">
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import DicesIcon from '@lucide/svelte/icons/dices';
	import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { courses as allCourses } from '#lib/catalog/index.js';
	import TodayCourse from '#lib/components/TodayCourse.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { courseProgress, mostStruggling, type CourseSummaries } from '#lib/course-progress.js';
	import { currentDay, formatDay, formatLongDay, planDays, weekday } from '#lib/planner.js';
	import { schedule } from '#lib/schedule.svelte.js';

	/** Of the bookmarked courses; others are never suggested. */
	let { summaries }: { summaries: CourseSummaries[] } = $props();

	let today = $state(currentDay());
	let plan = $derived(planDays(schedule.current, today, 1)[0]);

	/** The current week, or also the three after it. Weeks always start on Monday. */
	let expanded = $state(false);
	let monday = $derived(today - weekday(today));
	let days = $derived(planDays(schedule.current, monday, expanded ? 28 : 7));

	let candidates = $derived(
		summaries.map((entry) => ({ course: entry.course, progress: courseProgress(entry) }))
	);
	let planned = $derived(candidates.filter(({ course }) => plan.courses.includes(course.slug)));
	let fallback = $derived(planned.length ? undefined : mostStruggling(candidates));
	let shown = $derived(fallback ? [fallback] : planned);

	/** Tools of today's courses with topics that aren't mastered. */
	let openTools = $derived(
		shown.flatMap(({ course, progress }) =>
			progress.open.map(({ tool }) => ({ course: course.slug, tool }))
		)
	);

	function openRandomTool() {
		const choice = openTools[Math.floor(Math.random() * openTools.length)];
		return goto(resolve('/[course]/[tool]', choice));
	}

	let hasSchedule = $derived(
		schedule.current.exams.some(({ day }) => day >= today) ||
			schedule.current.weekdays.some((courses) => courses.length > 0)
	);

	const shortName = (slug: string) => allCourses.find((course) => course.slug === slug)?.short;

	function examText(slug: string) {
		const exam = schedule.current.exams.find(({ course }) => course === slug);
		const left = exam ? exam.day - today : -1;
		if (left < 0) return undefined;
		if (left === 0) return 'Exam today, good luck!';
		return left === 1 ? 'Exam tomorrow' : `Exam in ${left} days`;
	}

	function reason(slug: string) {
		const exam = examText(slug);
		if (fallback) {
			const weak = fallback.progress.areas.weak > 0;
			const why = weak ? 'you struggle with this the most' : 'this has the most left to master';
			return `Nothing planned: ${why}`;
		}
		if (plan.intensive) return exam ?? 'Exam training';
		return ['Learning day', exam].filter(Boolean).join(' · ');
	}
</script>

<!-- The page may stay open overnight. -->
<svelte:document onvisibilitychange={() => (today = currentDay())} />

{#if shown.length}
	<section aria-labelledby="today">
		<div class="mb-4 flex items-center justify-between gap-x-4">
			<div class="flex flex-wrap items-baseline gap-x-3">
				<h2 id="today" class="text-2xl font-semibold tracking-tight">Today</h2>
				<p class="text-muted-foreground">{formatLongDay(today)}</p>
			</div>
			<Button
				variant="outline"
				size="icon"
				aria-label="Open a random tool"
				title="Random tool that isn't mastered yet"
				disabled={!openTools.length}
				onclick={openRandomTool}
			>
				<DicesIcon />
			</Button>
		</div>

		<div class="space-y-4">
			{#each shown as { course, progress } (course.slug)}
				<TodayCourse {course} {progress} reason={reason(course.slug)} />
			{/each}
		</div>

		{#if hasSchedule}
			<div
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
						<li
							aria-current={day === today ? 'date' : undefined}
							class={[
								'group flex min-h-9 flex-wrap content-center items-center justify-center gap-x-1.5 rounded-md border px-1 py-1.5',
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
						</li>
					{/each}
				</ol>
			</div>
		{:else}
			<p class="mt-4 text-sm text-muted-foreground">
				Open a course to choose its learning days and exam date.
			</p>
		{/if}
	</section>
{/if}
