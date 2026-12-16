<script lang="ts">
	import { resolve } from '$app/paths';
	import { tools, type Course, type ToolSlug } from '#lib/catalog/index.js';
	import DailyChart from '#lib/components/DailyChart.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import MetricGrid from '#lib/components/MetricGrid.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import {
		accuracy,
		dayStreak,
		lastDays,
		totalAttempts,
		type PracticeSummary
	} from '#lib/practice.js';
	import { timeAgo } from '#lib/time-ago.js';
	import { timeTracking } from '#lib/time-tracking.svelte.js';

	interface Props {
		tool: ToolSlug;
		course: Course;
		at: number;
		/** Missing for tools that don't score anything. */
		summary?: PracticeSummary;
	}

	let { tool, course, at, summary }: Props = $props();

	let Icon = $derived(tools[tool].icon);

	const shownWeakAreas = 3;
	let hiddenWeakAreas = $derived((summary?.weakAreas.length ?? 0) - shownWeakAreas);

	function metricsOf({ counts, days, streak, tiers, remaining }: PracticeSummary) {
		const attempts = totalAttempts(counts);
		return [
			{ label: 'Accuracy', title: 'First attempts that were correct', value: accuracy(counts) },
			{ label: 'Attempts', value: attempts },
			{ label: 'Today', title: 'Attempts today', value: totalAttempts(lastDays(days, 1)[0]) },
			{ label: 'Streak', title: 'Correct first attempts in a row', value: streak },
			{ label: 'Day streak', title: 'Days in a row with practice', value: dayStreak(days) },
			{
				label: 'Mastered',
				title: 'Topics: exercise types, counted per difficulty',
				value: `${tiers.mastered}/${remaining.length}`
			}
		];
	}
</script>

<a
	href={resolve('/[course]/[tool]', { course: course.slug, tool })}
	aria-labelledby="recent-{tool}"
	class="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
>
	<Card.Root class="h-full transition-colors group-hover:bg-muted/50">
		<Card.Header>
			<Card.Description class="flex flex-wrap justify-between gap-x-4">
				<span class="font-mono">{course.slug}/{tool}</span>
				<span>{timeAgo(at)}</span>
			</Card.Description>
			<Card.Title id="recent-{tool}" class="flex items-center gap-2">
				<Icon class="size-4 shrink-0 text-primary" />
				{tools[tool].title}
			</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			{#if !summary}
				<p class="font-serif text-base text-muted-foreground">{tools[tool].description}</p>
			{:else}
				<MetricGrid metrics={metricsOf(summary)} />
				<DailyChart days={summary.days} showTime={timeTracking.isOn(tool)} />
				{#if summary.weakAreas.length}
					<div class="text-sm">
						<p class="font-medium">Needs practice</p>
						<ul class="mt-1 list-disc space-y-1 pl-5 marker:text-muted-foreground">
							{#each summary.weakAreas.slice(0, shownWeakAreas) as { name, difficulty } (name + difficulty)}
								<li>{name} <DifficultyBadge {difficulty} class="ml-1 align-middle" /></li>
							{/each}
						</ul>
						{#if hiddenWeakAreas > 0}
							<p class="mt-0.5 pl-5 text-muted-foreground">and {hiddenWeakAreas} more</p>
						{/if}
					</div>
				{/if}
			{/if}
		</Card.Content>
	</Card.Root>
</a>
