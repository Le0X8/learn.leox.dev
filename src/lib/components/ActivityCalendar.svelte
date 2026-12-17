<!--
	@component
	A year of practice, with a column for each week. The columns choose the week.
-->
<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { activityLevel, activityLevels, calendar } from '#lib/activity.js';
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

	const scrollToEnd: Attachment<HTMLElement> = (element) => {
		element.scrollLeft = element.scrollWidth;
	};

	const exercises = (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`;
	const describe = (day: number) =>
		`${formatLongDay(day)}: ${exercises(counts[day] ?? 0)}${habit.outcome(day) === 'frozen' ? ', saved by a freeze' : ''}`;
	const weekLabel = (monday: number) =>
		`Week of ${formatDay(monday, { day: '2-digit' })}. ${formatDay(monday, { month: 'long', year: 'numeric' })}: ${exercises(habit.total(monday, 7))}`;
</script>

<div class="flex gap-x-2 text-xs text-muted-foreground">
	<div
		class="grid shrink-0 grid-rows-[1rem_repeat(7,0.75rem)] gap-y-0.75 pt-0.5"
		aria-hidden="true"
	>
		<span></span>
		{#each ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as name, index (index)}
			<span class="leading-3">{name}</span>
		{/each}
	</div>
	<!-- On small screens, the newest weeks are visible first. -->
	<div class="-m-0.5 min-w-0 flex-1 overflow-x-auto p-1" {@attach scrollToEnd}>
		<div role="radiogroup" aria-label="Weeks" class="flex w-fit gap-x-0.75">
			{#each weeks as { monday, days, month } (monday)}
				<label class="group relative w-3 cursor-pointer">
					<input
						type="radio"
						name="week"
						class="peer sr-only"
						aria-label={weekLabel(monday)}
						checked={monday === selected}
						onchange={() => onselect(monday)}
					/>
					<span class="block h-4 whitespace-nowrap">{month ?? ''}</span>
					<!-- The outline takes half of the gap, so that it stays between the columns. -->
					<span
						class="mt-0.75 block space-y-0.75 rounded-[3px] outline-offset-1 outline-muted-foreground/60 group-hover:outline group-hover:outline-border peer-checked:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ring"
					>
						{#each days as day (day)}
							<span
								title={describe(day)}
								class={[
									'block size-3 rounded-[3px]',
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

<p class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
	{#each activityLevels as name, level (level)}
		<span class="flex items-center gap-1.5">
			<span class={['size-3 rounded-[3px]', fills[level]]} aria-hidden="true"></span>
			{name}
		</span>
	{/each}
</p>
