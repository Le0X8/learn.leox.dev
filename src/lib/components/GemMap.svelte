<!--
	@component
	All topics of a course as gems, by group, with the boss at the end. Before the saved data is loaded, all
	of them are missing, so the map always has the same size.
-->
<script lang="ts">
	import LockIcon from '@lucide/svelte/icons/lock';
	import SwordsIcon from '@lucide/svelte/icons/swords';
	import { resolve } from '$app/paths';
	import { tools } from '#lib/catalog/index.js';
	import { medalColors } from '#lib/components/achievement-icons.js';
	import Gem from '#lib/components/Gem.svelte';
	import { tierStyles } from '#lib/components/tiers.js';
	import type { CourseSummaries } from '#lib/course-progress.js';
	import { courseBosses } from '#lib/daily.svelte.js';
	import { tiers } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import type { TopicSummary } from '#lib/quests.js';
	import { fadesSoon } from '#lib/week.js';

	let { summaries }: { summaries: CourseSummaries } = $props();

	const today = currentDay();
	let course = $derived(summaries.course.slug);
	let rows = $derived(
		courseBosses(summaries, today).map((boss) => ({
			...boss,
			tools: boss.group.tools.flatMap((tool) => {
				const entry = summaries.tools.find((other) => other.tool === tool);
				return entry ? [{ tool, topics: entry.summarize().topics }] : [];
			})
		}))
	);
	let dull = $derived(
		rows
			.flatMap(({ tools }) => tools)
			.flatMap(({ topics }) => topics)
			.filter((topic) => fadesSoon(topic, today)).length
	);

	const difficultyNames = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

	function describe(topic: TopicSummary) {
		const { name, difficulty, tier, lastDay } = topic;
		const left = fadesSoon(topic, today) ? lastDay! - today : undefined;
		const fading =
			left === undefined
				? ''
				: left === 0
					? ', fades after today'
					: `, fades in ${left} ${left === 1 ? 'day' : 'days'}`;
		return `${name} (${difficultyNames[difficulty]}): ${tierStyles[tier].label.toLowerCase()}${fading}`;
	}
	const mastered = (topics: readonly TopicSummary[]) =>
		topics.filter(({ tier }) => tier === 'mastered').length;
</script>

<section aria-labelledby="gems">
	<h2 id="gems" class="text-base font-medium">Gems and bosses</h2>
	<ul class="mt-1 divide-y">
		{#each rows as { group, tools: groupTools, solid, total, unlocked, beaten, ready } (group.slug)}
			{@const BossIcon = group.boss.icon}
			<li
				class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 md:grid-cols-[11rem_minmax(0,1fr)_auto]"
			>
				<div class="min-w-0">
					<h3 lang="de" class="truncate font-medium">{group.title}</h3>
					<p class="text-muted-foreground tabular-nums">{solid} of {total} solid</p>
				</div>
				<ul
					class="flex flex-wrap items-center gap-x-4 gap-y-1.5 max-md:order-last max-md:col-span-2"
				>
					{#each groupTools as { tool, topics } (tool)}
						{@const ToolIcon = tools[tool].icon}
						<li class="flex flex-wrap items-center gap-x-0.5">
							<a
								href={resolve('/[course]/[tool]', { course, tool })}
								title={tools[tool].title}
								aria-label="{tools[tool].title}: {mastered(topics)} of {topics.length} mastered"
								class="mr-1 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
							>
								<ToolIcon class="size-4" />
							</a>
							{#each topics as topic, index (topic.kind + topic.difficulty)}
								<!-- For the mouse only: too many stops for the Tab key. The same topics are on the page of the tool. -->
								<a
									href="{resolve('/[course]/[tool]', {
										course,
										tool
									})}?topic={topic.kind}&level={topic.difficulty}"
									tabindex="-1"
									aria-hidden="true"
									title={describe(topic)}
									style:--glint-delay="{(index * 1.7) % 7}s"
									class="rounded-sm hover:bg-muted"
								>
									<Gem
										tier={topic.tier}
										difficulty={topic.difficulty}
										dull={fadesSoon(topic, today)}
									/>
								</a>
							{/each}
						</li>
					{/each}
				</ul>
				<a
					href="{resolve('/[course]/boss', { course })}#{group.slug}"
					title={ready
						? `Fight ${group.boss.name}`
						: unlocked
							? `${group.boss.name} comes back tomorrow`
							: `${group.boss.name} appears when all topics here are solid`}
					aria-label="{group.boss.name}, {ready
						? 'ready to fight'
						: unlocked
							? 'beaten today'
							: 'locked'}"
					class={[
						'relative grid size-10 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
						beaten
							? medalColors[beaten]
							: ready
								? 'bg-primary text-primary-foreground'
								: 'bg-muted text-muted-foreground'
					]}
				>
					<BossIcon class="size-5" />
					{#if ready || !unlocked}
						<span
							class="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border bg-card text-card-foreground"
						>
							{#if ready}
								<SwordsIcon class="size-3 text-primary" />
							{:else}
								<LockIcon class="size-3 text-muted-foreground" />
							{/if}
						</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
	<div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t pt-3 text-muted-foreground">
		{#each tiers as tier (tier)}
			<span class="flex items-center gap-1.5"><Gem {tier} /> {tierStyles[tier].label}</span>
		{/each}
		{#each ['easy', 'medium', 'hard'] as const as difficulty (difficulty)}
			<span class="flex items-center gap-1.5">
				<Gem tier="solid" {difficulty} />
				{difficultyNames[difficulty]}
			</span>
		{/each}
		<span class="flex items-center gap-1.5 tabular-nums">
			<Gem tier="mastered" dull /> Fades within a week: {dull}
		</span>
	</div>
</section>
