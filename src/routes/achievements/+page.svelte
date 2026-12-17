<script lang="ts">
	import { untrack } from 'svelte';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import FlagIcon from '@lucide/svelte/icons/flag';
	import LockIcon from '@lucide/svelte/icons/lock';
	import StarIcon from '@lucide/svelte/icons/star';
	import ZapIcon from '@lucide/svelte/icons/zap';
	import {
		achievementGroups,
		allQuestsStars,
		leveled,
		leveledIds,
		medals,
		questStars,
		ringStyleIds,
		ringStyles,
		secretIds,
		totalLevels,
		type AchievementId,
		type LeveledId,
		type RingStyle
	} from '#lib/achievements.js';
	import { achievements, achievementValues } from '#lib/achievements.svelte.js';
	import AchievementCard from '#lib/components/AchievementCard.svelte';
	import { achievementIcons } from '#lib/components/achievement-icons.js';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import GoalRing from '#lib/components/GoalRing.svelte';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { habit } from '#lib/habit.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay } from '#lib/planner.js';
	import { questsPerDay } from '#lib/quests.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let values = $derived(saved.ready ? achievementValues(data.summaries) : undefined);
	let { earned, stars, ring } = $derived(achievements);
	/** Those that are about a record also show the current run. */
	let now = $derived.by((): Partial<Record<AchievementId, string>> => {
		if (!saved.ready) return { row: '', streak: '', bestDay: '' };
		const { count, streak } = habit.on(currentDay());
		return {
			row: `Now: ${achievements.row} in a row`,
			streak: `Now: ${streak.current} in a row`,
			bestDay: `Today: ${count}`
		};
	});
	let levels = $derived(Object.values(earned).reduce((sum, level) => sum + level, 0));
	let fresh = $state.raw<readonly AchievementId[]>([]);

	$effect(() => {
		if (!saved.ready) return;
		untrack(() => {
			achievements.update(data.summaries);
			fresh = achievements.unseen;
			achievements.markSeen();
		});
	});

	const groups = Object.entries(achievementGroups).map(([name, entries]) => ({
		name,
		ids: Object.keys(entries) as LeveledId[]
	}));

	/** Those with the largest share of their next level. */
	let closest = $derived(
		values &&
			leveledIds
				.flatMap((id) => {
					const next = leveled[id].levels.at(earned[id] ?? 0);
					return next ? [{ id, value: values[id], next }] : [];
				})
				.filter(({ value, next }) => value < next)
				.toSorted((a, b) => b.value / b.next - a.value / a.next)
				.slice(0, 3)
	);
	let unlocked = $derived(achievements.rings);
	const ringNeeds = (id: RingStyle) => {
		const { needs, count } = ringStyles[id];
		if (needs === 'stars') return `${count} stars`;
		if (needs === 'runs') return `${count} runs`;
		return 'an overclocked run';
	};
</script>

<svelte:head>
	<title>Achievements · zufaulzumlernen</title>
</svelte:head>

<div class="flex items-center justify-between gap-x-4">
	<h1 class="text-2xl font-semibold tracking-tight">
		Achievements
		<GermanTerm term="Erfolge" />
	</h1>
	<Button href={resolve('/week')} variant="outline"><CalendarDaysIcon /> Activity</Button>
</div>
<p class="mt-1 text-muted-foreground">Levels stay once you reach them, even if topics fade.</p>

<Card.Root role="region" aria-label="Stars" class="mt-6">
	<Card.Content class="grid gap-x-12 gap-y-8 md:grid-cols-2">
		<div>
			<div class="flex gap-x-6">
				<!-- Wide enough for four digits, so that the levels stay in place. -->
				<div class="min-w-42">
					<div
						class="flex h-12 items-center gap-2 text-5xl leading-none font-semibold tabular-nums"
					>
						{#if saved.ready}{stars}{:else}<Skeleton class="h-10 w-20" />{/if}
						<StarIcon class="size-8 fill-gold text-gold" aria-hidden="true" />
					</div>
					<p class="mt-2 font-medium">{stars === 1 ? 'star' : 'stars'}</p>
				</div>
				<div>
					<div class="flex h-12 items-center text-5xl leading-none font-semibold tabular-nums">
						{#if saved.ready}{levels}{:else}<Skeleton class="h-10 w-16" />{/if}
					</div>
					<p class="mt-2 font-medium">of {totalLevels} levels</p>
				</div>
			</div>
			<p class="mt-4 text-muted-foreground">
				A quest earns {questStars} star, and all {questsPerDay} of a day earn {allQuestsStars} more. Every
				level of an achievement earns more than the one before.
			</p>
		</div>
		<div>
			<h2 class="text-base font-medium">Almost there</h2>
			<ul class="mt-3 space-y-3">
				{#if closest}
					{#each closest as { id, value, next } (id)}
						{@const Icon = achievementIcons[id]}
						<li class="flex h-10 items-center gap-3">
							<Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />
							<div class="min-w-0 flex-1">
								<p class="flex justify-between gap-x-4">
									<span class="truncate font-medium">{leveled[id].title}</span>
									<span class="shrink-0 text-muted-foreground tabular-nums">
										{value.toLocaleString('en')} of {next.toLocaleString('en')}
									</span>
								</p>
								<div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
									<div
										class="h-full rounded-full bg-primary"
										style:width="{(value / next) * 100}%"
									></div>
								</div>
							</div>
						</li>
					{/each}
				{:else}
					{#each { length: 3 }, index (index)}<li><Skeleton class="h-10 w-full" /></li>{/each}
				{/if}
			</ul>
		</div>

		<div class="md:col-span-2">
			<h2 class="text-base font-medium">Ring style</h2>
			<p class="text-muted-foreground">
				{#if unlocked.length < ringStyleIds.length}
					Stars and runs unlock new looks for your daily ring. Stars are never spent.
				{:else}
					You unlocked all of them.
				{/if}
			</p>
			<ToggleGroup.Root
				type="single"
				variant="outline"
				spacing={2}
				aria-label="Ring style"
				class="mt-4 grid w-full grid-cols-2 min-[26rem]:grid-cols-4 lg:grid-cols-8"
				bind:value={
					() => ring,
					// Empty when the active one is clicked again: keep it.
					(style) => {
						achievements.ring = ringStyleIds.find((id) => id === style) ?? ring;
					}
				}
			>
				{#each ringStyleIds as id (id)}
					{@const { name, needs, count } = ringStyles[id]}
					{@const locked = !unlocked.includes(id)}
					<ToggleGroup.Item
						value={id}
						disabled={locked}
						aria-label={locked ? `${name}, unlocked with ${ringNeeds(id)}` : name}
						class="h-auto flex-col gap-2 py-3 data-[state=on]:border-primary"
					>
						<GoalRing count={7} goal={10} done={false} strokeWidth={13} look={id} class="size-12" />
						<span class="leading-5">{name}</span>
						<span class="flex h-5 items-center gap-1 text-xs text-muted-foreground tabular-nums">
							{#if locked}
								<LockIcon class="size-3" />
								{count}
								{#if needs === 'stars'}
									<StarIcon class="size-3 fill-gold text-gold" />
								{:else if needs === 'runs'}
									<FlagIcon class="size-3" />
								{:else}
									<ZapIcon class="size-3" />
								{/if}
							{:else}
								{id === ring ? 'In use' : 'Unlocked'}
							{/if}
						</span>
					</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	</Card.Content>
</Card.Root>

{#snippet list(name: string, ids: readonly AchievementId[])}
	<section class="mt-10" aria-labelledby="group-{name}">
		<h2 id="group-{name}" class="text-xl font-semibold tracking-tight">{name}</h2>
		<div role="list" class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each ids as id (id)}
				<AchievementCard
					{id}
					level={earned[id] ?? 0}
					value={values?.[id]}
					now={now[id]}
					isNew={fresh.includes(id)}
				/>
			{/each}
		</div>
	</section>
{/snippet}

{#each groups as { name, ids } (name)}
	{@render list(name, ids)}
{/each}
{@render list('Secrets', secretIds)}

<p class="mt-6 text-sm text-muted-foreground">
	Levels: {medals.join(', ')}.
</p>
