<!--
	@component
	Goal, streak and quests of today. Its height is also in HomeSkeleton.
-->
<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import FlameIcon from '@lucide/svelte/icons/flame';
	import SnowflakeIcon from '@lucide/svelte/icons/snowflake';
	import StarIcon from '@lucide/svelte/icons/star';
	import ZapIcon from '@lucide/svelte/icons/zap';
	import { resolve } from '$app/paths';
	import { allQuestsStars } from '#lib/achievements.js';
	import { achievements } from '#lib/achievements.svelte.js';
	import { coursesLinking, tools } from '#lib/catalog/index.js';
	import DailyRuns from '#lib/components/DailyRuns.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GoalRing from '#lib/components/GoalRing.svelte';
	import { questIcons } from '#lib/components/quest-icons.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { quests } from '#lib/daily.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { questTarget, questTool, questTypes, type Quest } from '#lib/quests.js';
	import type { RunType } from '#lib/runs.js';
	import { runs } from '#lib/runs.svelte.js';

	interface Props {
		today: number;
		goal: number;
		/** Runs of the day. */
		runTypes: readonly RunType[];
		/** Without learning days or exams, there is no streak. */
		hasSchedule: boolean;
	}

	let { today, goal, runTypes, hasSchedule }: Props = $props();

	let { count, learningDay, minimum, goalReached, streak } = $derived(habit.on(today));
	let done = $derived(goalReached || count >= goal);
	let items = $derived(quests.on(today));

	let goalNote = $derived.by(() => {
		if (done) return 'Daily goal reached';
		if (count >= minimum) return `Minimum reached, ${goal - count} more for the full goal`;
		return learningDay
			? `${minimum - count} more to ${streak.current ? 'keep the' : 'start a'} streak`
			: `${goal - count} more for the daily goal`;
	});
	let streakNote = $derived.by(() => {
		if (!hasSchedule) return 'Choose learning days on the course page to start a streak';
		return learningDay ? undefined : 'Free day, your streak is safe';
	});

	/** Quests about anything lead to the course, the others to their tool. */
	function targetOf(quest: Quest) {
		const tool = questTool(quest);
		const linking = tool ? coursesLinking(tool) : favorites.courses;
		return { tool, course: (linking.find(({ slug }) => favorites.has(slug)) ?? linking[0]).slug };
	}

	let { stars } = $derived(achievements);
	let overclocked = $derived(runs.overclocked(today));
</script>

<Card.Root role="group" aria-label="Daily goal">
	<Card.Content class="grid gap-x-12 gap-y-6 md:grid-cols-2">
		<div class="flex min-h-32 items-center gap-4 sm:gap-5">
			<GoalRing {count} {goal} {minimum} {done} glowing={overclocked} class="size-24 sm:size-28">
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
							streak.current && (!learningDay || count >= minimum)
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

		<div class="min-w-0"><DailyRuns {today} types={runTypes} /></div>

		<div class="min-w-0 md:col-span-2">
			<div class="flex items-center justify-between gap-x-4">
				<h3 class="flex flex-wrap items-center gap-x-2 text-base font-medium">
					Quests of the day
					{#if overclocked}<Badge><ZapIcon /> Double stars</Badge>{/if}
				</h3>
				<a
					href={resolve('/achievements')}
					title="Each quest earns a star, and all of them {allQuestsStars} more. Stars unlock ring styles."
					class="flex shrink-0 items-center gap-1 rounded-sm font-medium tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<StarIcon class="size-4 fill-gold text-gold" aria-hidden="true" />
					{stars}
					{stars === 1 ? 'star' : 'stars'}
				</a>
			</div>
			{#if items.length}
				<ol aria-label="Quests" class="mt-3 grid gap-x-12 gap-y-2 sm:grid-cols-2">
					{#each items as quest, index (quest.type)}
						{@const { type, topic, count, done } = quest}
						{@const Icon = done ? CircleCheckIcon : questIcons[type]}
						{@const target = questTarget(type)}
						{@const { course, tool } = targetOf(quest)}
						<li class="flex min-w-0 items-start gap-x-2.5">
							<Icon class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
							<div class="min-w-0 flex-1">
								<a
									href="{questTypes[type].scope === 'run'
										? resolve('/run')
										: tool
											? resolve('/[course]/[tool]', { course, tool })
											: resolve('/[course]', { course })}{tool && !done
										? `?quest=${index + 1}`
										: ''}"
									class={[
										'block truncate leading-5 font-medium underline-offset-4 outline-none hover:underline focus-visible:underline',
										done && 'text-muted-foreground line-through'
									]}
								>
									{questTypes[type].title}
								</a>
								<p class="flex h-5 items-center gap-x-2 text-muted-foreground">
									{#if topic}
										<span class="truncate">{topic.name}</span>
										<DifficultyBadge difficulty={topic.difficulty} />
									{:else if target}
										<span class="truncate tabular-nums">
											{quest.tool ? `${tools[quest.tool].title}: ` : ''}{target.target > 1
												? `${count} of ${target.target} `
												: ''}{target.unit}
										</span>
									{/if}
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
