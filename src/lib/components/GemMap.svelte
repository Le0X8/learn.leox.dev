<!--
	@component
	The bosses of a course in one row, each with a ring that shows how much of its group is solid. Below, if
	expanded, all topics as gems, with the boss at the end of its group.
-->
<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import { resolve } from '$app/paths';
	import { tools } from '#lib/catalog/index.js';
	import BossBadge from '#lib/components/BossBadge.svelte';
	import Gem from '#lib/components/Gem.svelte';
	import { tierStyles } from '#lib/components/tiers.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { CourseSummaries } from '#lib/course-progress.js';
	import { courseBosses } from '#lib/daily.svelte.js';
	import { tiers } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import type { TopicSummary } from '#lib/quests.js';
	import { fadesSoon } from '#lib/week.js';

	let { summaries }: { summaries: CourseSummaries } = $props();

	const today = currentDay();
	let expanded = $state(false);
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
	<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
		<h2 id="gems" class="text-base font-medium max-sm:order-1">Gems and bosses</h2>
		<ul
			class="flex justify-between gap-x-3 max-sm:order-3 max-sm:w-full max-sm:gap-x-0 max-[22rem]:flex-wrap max-[22rem]:justify-start"
		>
			{#each rows as boss (boss.group.slug)}
				<li><BossBadge {course} {boss} /></li>
			{/each}
		</ul>
		<Button
			variant="outline"
			size="sm"
			class="max-sm:order-2"
			aria-expanded={expanded}
			aria-controls="gem-map"
			onclick={() => (expanded = !expanded)}
		>
			{expanded ? 'Hide gems' : 'Show gems'}
			<ChevronDownIcon class={['transition-transform', expanded && 'rotate-180']} />
		</Button>
	</div>

	{#if expanded}
		<div id="gem-map" class="mt-5">
			<ul class="divide-y border-t">
				{#each rows as boss (boss.group.slug)}
					{@const { group, tools: groupTools, solid, total } = boss}
					<li
						class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 md:grid-cols-[11rem_minmax(0,1fr)_auto]"
					>
						<div class="min-w-0">
							<h3 lang="de" class="truncate font-medium">{group.title}</h3>
							<p class="shrink-0 text-muted-foreground tabular-nums">{solid} of {total} solid</p>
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
						<BossBadge {course} {boss} />
					</li>
				{/each}
			</ul>
			<div
				class="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t pt-3 text-muted-foreground"
			>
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
		</div>
	{/if}
</section>
