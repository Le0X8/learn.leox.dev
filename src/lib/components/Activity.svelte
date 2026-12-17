<!--
	@component
	The activity calendar, and next to it the numbers of the chosen week.
-->
<script lang="ts">
	import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
	import { resolve } from '$app/paths';
	import { calendar, yearSummary } from '#lib/activity.js';
	import ActivityCalendar from '#lib/components/ActivityCalendar.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { CourseSummaries } from '#lib/course-progress.js';
	import { habit } from '#lib/habit.svelte.js';
	import { currentDay, dateKey, formatDay, weekday } from '#lib/planner.js';
	import { weekStats } from '#lib/week-stats.js';

	let { summaries }: { summaries: CourseSummaries[] } = $props();

	let today = $state(currentDay());
	/** Chosen in the calendar. */
	let selected = $state<number>();
	let monday = $derived(selected ?? today - weekday(today));
	let year = $derived(yearSummary(calendar(today), habit.counts));
	let stats = $derived(weekStats(summaries, monday, today));

	const date = (day: number) =>
		`${formatDay(day, { day: '2-digit' })}. ${formatDay(day, { month: 'short' })}`;
</script>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

<section aria-labelledby="activity">
	<div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
		<h2 id="activity" class="text-2xl font-semibold tracking-tight">Activity</h2>
		<p class="text-muted-foreground tabular-nums">
			{year.exercises.toLocaleString('en')}
			{year.exercises === 1 ? 'exercise' : 'exercises'} on {year.days}
			{year.days === 1 ? 'day' : 'days'} in the last year
		</p>
	</div>
	<Card.Root>
		<Card.Content
			class="grid gap-x-8 gap-y-5 max-lg:divide-y lg:grid-cols-[auto_minmax(0,1fr)] lg:divide-x"
		>
			<div class="min-w-0 max-lg:pb-5 lg:pr-8">
				<ActivityCalendar
					{today}
					selected={monday}
					onselect={(chosen: number) => (selected = chosen)}
				/>
			</div>
			<div role="group" aria-label="Numbers of the week" class="flex flex-col">
				<p class="font-medium tabular-nums" aria-live="polite">
					{date(monday)} to {date(monday + 6)}
				</p>
				<dl class="mt-2 space-y-1">
					{#each stats as { label, value } (label)}
						<div class="flex justify-between gap-x-3">
							<dt class="truncate text-muted-foreground">{label}</dt>
							<dd class="font-medium tabular-nums">{value}</dd>
						</div>
					{/each}
				</dl>
				<a
					href="{resolve('/week')}?week={dateKey(monday)}"
					class="mt-auto flex w-fit items-center gap-1 rounded-sm pt-2 font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					Weekly review <ArrowRightIcon class="size-4" aria-hidden="true" />
				</a>
			</div>
		</Card.Content>
	</Card.Root>
</section>
