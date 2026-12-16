<!--
	@component
	The courses planned for today with their progress, and a preview of the next days.
-->
<script lang="ts">
	import { courses as allCourses } from '#lib/catalog/index.js';
	import TodayCourse from '#lib/components/TodayCourse.svelte';
	import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
	import { courseProgress, mostStruggling, type CourseSummaries } from '#lib/course-progress.js';
	import { dayNumber, formatDay, formatLongDay, planDays } from '#lib/planner.js';
	import { schedule } from '#lib/schedule.svelte.js';

	/** Of the bookmarked courses; others are never suggested. */
	let { summaries }: { summaries: CourseSummaries[] } = $props();

	const previewDays = 7;

	let today = $state(dayNumber(new Date()));
	let days = $derived(planDays(schedule.current, today, previewDays));
	let plan = $derived(days[0]);

	let candidates = $derived(
		summaries.map((entry) => ({ course: entry.course, progress: courseProgress(entry) }))
	);
	let planned = $derived(candidates.filter(({ course }) => plan.courses.includes(course.slug)));
	let fallback = $derived(planned.length ? undefined : mostStruggling(candidates));
	let shown = $derived(fallback ? [fallback] : planned);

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
<svelte:document onvisibilitychange={() => (today = dayNumber(new Date()))} />

{#if shown.length}
	<section aria-labelledby="today">
		<div class="mb-4 flex flex-wrap items-baseline gap-x-3">
			<h2 id="today" class="text-2xl font-semibold tracking-tight">Today</h2>
			<p class="text-muted-foreground">
				{formatLongDay(today)}
			</p>
		</div>

		<div class="space-y-4">
			{#each shown as { course, progress } (course.slug)}
				<TodayCourse {course} {progress} reason={reason(course.slug)} />
			{/each}
		</div>

		{#if hasSchedule}
			<ol aria-label="Next days" class="mt-4 grid grid-cols-7 gap-1 text-center text-sm sm:gap-2">
				{#each days as { day, courses, exams } (day)}
					<li
						aria-current={day === today ? 'date' : undefined}
						class="group flex flex-wrap content-start items-center justify-center gap-x-1.5 rounded-md border px-1 py-1.5"
					>
						<span
							class="w-full text-muted-foreground group-aria-[current=date]:font-medium group-aria-[current=date]:text-primary lg:w-auto"
						>
							{formatDay(day, { weekday: 'short' })}
							<span class="hidden sm:inline">{formatDay(day, { day: 'numeric' })}</span>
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
		{:else}
			<p class="mt-4 text-sm text-muted-foreground">
				Open a course to choose its learning days and exam date.
			</p>
		{/if}
	</section>
{/if}
