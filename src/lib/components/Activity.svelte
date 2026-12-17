<!--
	@component
	The activity calendar, and next to it the numbers of the chosen week. Its details can be expanded.
-->
<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { calendar, yearSummary } from '#lib/activity.js';
	import ActivityCalendar from '#lib/components/ActivityCalendar.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import WeekReview from '#lib/components/WeekReview.svelte';
	import type { CourseSummaries } from '#lib/course-progress.js';
	import { habit } from '#lib/habit.svelte.js';
	import { currentDay, formatDay, weekday } from '#lib/planner.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { reviewedWeek } from '#lib/week.js';
	import { weekStats } from '#lib/week-stats.js';
	import { weeks } from '#lib/week.svelte.js';

	let { summaries }: { summaries: CourseSummaries[] } = $props();

	let today = $state(currentDay());
	let expanded = $derived(weeks.opened !== undefined);
	/** Chosen in the calendar. */
	let selected = $state<number>();
	/** The details can also be opened from elsewhere, for a certain week. */
	let monday = $derived(weeks.opened ?? selected ?? today - weekday(today));
	let columns = $derived(calendar(today));
	let year = $derived(yearSummary(columns, habit.counts));
	let stats = $derived(weekStats(summaries, monday, today));

	function choose(week: number) {
		selected = week;
		if (expanded) open(week);
	}
	function open(week: number) {
		weeks.opened = week;
		// Then there is no need to suggest it anymore.
		if (week >= reviewedWeek(today)) weeks.see(reviewedWeek(today));
	}
	function toggle() {
		selected = monday;
		if (expanded) weeks.opened = undefined;
		else open(monday);
	}

	const date = (day: number) =>
		`${formatDay(day, { day: '2-digit' })}. ${formatDay(day, { month: 'short' })}`;
</script>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

<!-- The skeleton stands for it without the details. -->
<section
	aria-labelledby="activity"
	class="scroll-mt-4"
	{@attach !expanded && rememberHeight('activity', { evenAfterInput: true })}
>
	<div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
		<h2 id="activity" class="text-2xl font-semibold tracking-tight max-[22rem]:text-xl">
			Activity
		</h2>
		<p class="text-muted-foreground tabular-nums">
			{year.exercises.toLocaleString('en')}
			{year.exercises === 1 ? 'exercise' : 'exercises'} on {year.days}
			{year.days === 1 ? 'day' : 'days'} in the last year
		</p>
	</div>
	<Card.Root>
		<Card.Content
			class="grid gap-x-8 gap-y-5 max-xl:divide-y xl:grid-cols-[auto_minmax(0,1fr)] xl:divide-x"
		>
			<div class="min-w-0 max-xl:pb-5 xl:pr-8">
				<ActivityCalendar {today} selected={monday} onselect={choose} />
			</div>
			<div role="group" aria-label="Numbers of the week" class="flex flex-col">
				<p class="font-medium whitespace-nowrap tabular-nums" aria-live="polite">
					{date(monday)} to {date(monday + 6)}
				</p>
				<dl class="my-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:max-xl:grid-cols-4">
					{#each stats as { label, value } (label)}
						<div class="flex flex-col">
							<dt class="order-last text-xs text-muted-foreground">{label}</dt>
							<dd class="text-base leading-tight font-semibold tabular-nums">{value}</dd>
						</div>
					{/each}
				</dl>
				<div class="mt-auto flex items-center justify-between gap-x-1">
					<Button
						variant="outline"
						size="sm"
						aria-expanded={expanded}
						aria-controls="week-details"
						onclick={toggle}
					>
						Details
						<ChevronDownIcon class={['transition-transform', expanded && 'rotate-180']} />
					</Button>
					<div class="flex">
						<Button
							variant="ghost"
							size="icon-xs"
							aria-label="Week before"
							disabled={monday <= columns[0].monday}
							onclick={() => choose(monday - 7)}
						>
							<ChevronLeftIcon />
						</Button>
						<Button
							variant="ghost"
							size="icon-xs"
							aria-label="Week after"
							disabled={monday + 7 > today}
							onclick={() => choose(monday + 7)}
						>
							<ChevronRightIcon />
						</Button>
					</div>
				</div>
			</div>
		</Card.Content>
		{#if expanded}
			<div id="week-details" class="contents">
				<WeekReview {summaries} {monday} {today} />
			</div>
		{/if}
	</Card.Root>
</section>
