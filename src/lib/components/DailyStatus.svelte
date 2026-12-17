<!--
	@component
	Small version of the daily goal for tool pages. The goal depends on all tools, so it is loaded
	after the page; until then, the space is reserved.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import FlameIcon from '@lucide/svelte/icons/flame';
	import GoalRing from '#lib/components/GoalRing.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { daily } from '#lib/daily.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { runs } from '#lib/runs.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay } from '#lib/planner.js';

	onMount(() => void daily.load());

	let today = $state(currentDay());
	let goal = $derived(saved.ready ? daily.goal(today) : undefined);
	let { count, learningDay, minimum, goalReached, streak } = $derived(habit.on(today));
	let done = $derived(goalReached || (goal !== undefined && count >= goal));
</script>

<svelte:document onvisibilitychange={() => (today = currentDay())} />

{#if !saved.ready}
	<Skeleton class="hidden h-7 w-36 in-[.has-favorite-courses]:block" />
{:else if favorites.courses.length}
	<div
		role="group"
		aria-label="Daily goal"
		class="flex h-7 min-w-36 items-center gap-4 text-sm sm:justify-end"
	>
		{#if goal === undefined}
			<Skeleton class="h-7 w-full" />
		{:else}
			<span class="flex items-center gap-2 tabular-nums" title="Exercises today">
				<GoalRing
					{count}
					{goal}
					{minimum}
					{done}
					glowing={runs.overclocked(today)}
					strokeWidth={15}
					class="size-7"
				>
					{#if done}<CheckIcon class="size-3.5 text-primary" aria-hidden="true" />{/if}
				</GoalRing>
				<span>{count}<span class="text-muted-foreground">/{goal}</span></span>
				<span class="sr-only">exercises today</span>
			</span>
			<span class="flex items-center gap-1 tabular-nums" title="Learning days in a row">
				<FlameIcon
					class={[
						'size-4',
						streak.current && (!learningDay || count >= minimum)
							? 'text-primary'
							: 'text-muted-foreground'
					]}
					aria-hidden="true"
				/>
				{streak.current}
				<span class="sr-only">learning days in a row</span>
			</span>
		{/if}
	</div>
{/if}
