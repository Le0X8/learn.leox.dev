<!--
	@component
	A year of practice, with a column for each week. The columns choose the week that is shown below.
-->
<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { activityLevel, activityLevels, calendar, yearSummary } from '#lib/activity.js';
	import { habit } from '#lib/habit.svelte.js';
	import { formatDay, formatLongDay } from '#lib/planner.js';

	interface Props {
		today: number;
		/** Monday of the chosen week. */
		selected: number;
		onselect: (monday: number) => void;
	}

	let { today, selected, onselect }: Props = $props();

	const fills = ['bg-muted', 'bg-primary/25', 'bg-primary/50', 'bg-primary/75', 'bg-primary'];

	let weeks = $derived(calendar(today));
	let counts = $derived(habit.counts);
	let year = $derived(yearSummary(weeks, counts));

	const scrollToEnd: Attachment<HTMLElement> = (element) => {
		element.scrollLeft = element.scrollWidth;
	};

	const exercises = (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`;
	const describe = (day: number) =>
		`${formatLongDay(day)}: ${exercises(counts[day] ?? 0)}${habit.outcome(day) === 'frozen' ? ', saved by a freeze' : ''}`;
	const weekLabel = (monday: number) =>
		`Week of ${formatDay(monday, { day: '2-digit' })}. ${formatDay(monday, { month: 'long', year: 'numeric' })}: ${exercises(habit.total(monday, 7))}`;
</script>

<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
	<h2 id="activity" class="text-base font-medium">Your year</h2>
	<p class="text-muted-foreground tabular-nums">
		{exercises(year.exercises)} on {year.days}
		{year.days === 1 ? 'day' : 'days'}
	</p>
</div>

<div class="mt-3 flex gap-x-2 text-xs text-muted-foreground">
	<div class="grid shrink-0 grid-rows-[1rem_repeat(7,0.875rem)] gap-y-0.75" aria-hidden="true">
		<span></span>
		{#each ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as name, index (index)}
			<span class="leading-3.5">{name}</span>
		{/each}
	</div>
	<!-- On small screens, the newest weeks are visible first. -->
	<div class="-m-0.5 min-w-0 flex-1 overflow-x-auto p-0.5 pb-2" {@attach scrollToEnd}>
		<div role="radiogroup" aria-labelledby="activity" class="flex w-fit gap-x-0.75">
			{#each weeks as { monday, days, month } (monday)}
				<label
					class="relative w-3.5 cursor-pointer rounded-sm outline-2 outline-transparent hover:outline-border has-checked:outline-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
				>
					<input
						type="radio"
						name="week"
						class="sr-only"
						aria-label={weekLabel(monday)}
						checked={monday === selected}
						onchange={() => onselect(monday)}
					/>
					<span class="block h-4 whitespace-nowrap">{month ?? ''}</span>
					<span class="mt-0.75 block space-y-0.75">
						{#each days as day (day)}
							<span
								title={describe(day)}
								class={[
									'block size-3.5 rounded-[3px]',
									fills[activityLevel(day, counts[day] ?? 0)],
									habit.outcome(day) === 'frozen' && 'border border-dashed border-primary'
								]}
							></span>
						{/each}
					</span>
				</label>
			{/each}
		</div>
	</div>
</div>

<p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
	{#each activityLevels as name, level (level)}
		<span class="flex items-center gap-1.5">
			<span class={['size-3.5 rounded-[3px]', fills[level]]} aria-hidden="true"></span>
			{name}
		</span>
	{/each}
</p>
