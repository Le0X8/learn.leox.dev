<!--
	@component
	Goal, streak and quests of today. Its height is also in HomeSkeleton.
-->
<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import FlameIcon from '@lucide/svelte/icons/flame';
	import SnowflakeIcon from '@lucide/svelte/icons/snowflake';
	import { resolve } from '$app/paths';
	import { coursesLinking } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GoalRing from '#lib/components/GoalRing.svelte';
	import { questIcons } from '#lib/components/quest-icons.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { quests } from '#lib/daily.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { minimumGoal } from '#lib/habit.js';
	import { habit } from '#lib/habit.svelte.js';
	import { questTitles } from '#lib/quests.js';

	interface Props {
		today: number;
		goal: number;
		/** Without learning days or exams, there is no streak. */
		hasSchedule: boolean;
	}

	let { today, goal, hasSchedule }: Props = $props();

	let { count, learningDay, goalReached, streak } = $derived(habit.on(today));
	let done = $derived(goalReached || count >= goal);
	let items = $derived(quests.on(today));

	let goalNote = $derived.by(() => {
		if (done) return 'Daily goal reached';
		if (count >= minimumGoal) return `Minimum reached, ${goal - count} more for the full goal`;
		return learningDay
			? `${minimumGoal - count} more to ${streak.current ? 'keep the' : 'start a'} streak`
			: `${goal - count} more for the daily goal`;
	});
	let streakNote = $derived.by(() => {
		if (!hasSchedule) return 'Choose learning days on the course page to start a streak';
		return learningDay ? undefined : 'Free day, your streak is safe';
	});

	const courseOf = (tool: (typeof items)[number]['tool']) => {
		const courses = coursesLinking(tool);
		return (courses.find(({ slug }) => favorites.has(slug)) ?? courses[0]).slug;
	};
</script>

<Card.Root role="group" aria-label="Daily goal">
	<Card.Content class="grid gap-x-12 gap-y-6 md:grid-cols-2">
		<div class="flex min-h-32 items-center gap-4 sm:gap-5">
			<GoalRing {count} {goal} {done} class="size-24 sm:size-28">
				<p class="text-center">
					{#if done}
						<CheckIcon class="mx-auto -mb-0.5 size-5 text-primary" aria-hidden="true" />
					{/if}
					<span class="block text-2xl leading-7 font-semibold tabular-nums">{count}</span>
					<span class="block text-xs text-muted-foreground tabular-nums">of {goal}</span>
				</p>
			</GoalRing>
			<div class="min-w-0">
				<h3 class="text-base font-medium">Exercises today</h3>
				<p class="text-muted-foreground">{goalNote}</p>
				<p class="mt-2.5 flex items-center gap-x-1.5 font-medium">
					<FlameIcon
						class={[
							'size-4 shrink-0',
							streak.current && (!learningDay || count >= minimumGoal)
								? 'text-primary'
								: 'text-muted-foreground'
						]}
						aria-hidden="true"
					/>
					{streak.current} learning {streak.current === 1 ? 'day' : 'days'} in a row
				</p>
				<p class="flex flex-wrap items-center gap-x-3 text-muted-foreground">
					{#if streakNote}
						{streakNote}
					{:else}
						<span>Longest: {streak.longest}</span>
						<span
							class="flex items-center gap-1"
							title="Saves your streak on a missed day. You earn one every 7 learning days."
						>
							<SnowflakeIcon class="size-3.5" aria-hidden="true" />
							{streak.freezes}
							{streak.freezes === 1 ? 'freeze' : 'freezes'}
						</span>
					{/if}
				</p>
			</div>
		</div>

		<div class="min-w-0">
			<h3 class="text-base font-medium">Quests of the day</h3>
			{#if items.length}
				<ol class="mt-3 space-y-2">
					{#each items as { type, tool, kind, name, difficulty, done }, index (tool + kind + difficulty)}
						{@const Icon = done ? CircleCheckIcon : questIcons[type]}
						<li class="flex items-start gap-x-2.5">
							<Icon class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
							<div class="min-w-0 flex-1">
								<a
									href="{resolve('/[course]/[tool]', { course: courseOf(tool), tool })}{done
										? ''
										: `?quest=${index + 1}`}"
									class={[
										'block truncate leading-5 font-medium underline-offset-4 outline-none hover:underline focus-visible:underline',
										done && 'text-muted-foreground line-through'
									]}
								>
									{questTitles[type]}
								</a>
								<p class="flex h-5 items-center gap-x-2 text-muted-foreground">
									<span class="truncate">{name}</span>
									<DifficultyBadge {difficulty} />
									{#if done}<span class="sr-only">Done</span>{/if}
								</p>
							</div>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="mt-1 text-muted-foreground">Nothing left to do today, everything is mastered.</p>
			{/if}
		</div>
	</Card.Content>
</Card.Root>
