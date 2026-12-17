<!--
	@component
	Progress across all tools and the map of all topics, for the course page. Without `progress`, a skeleton
	of the same size.
-->
<script lang="ts">
	import { tools } from '#lib/catalog/index.js';
	import CourseMastery from '#lib/components/CourseMastery.svelte';
	import GemMap from '#lib/components/GemMap.svelte';
	import TopicLink from '#lib/components/TopicLink.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { CourseProgress, CourseSummaries } from '#lib/course-progress.js';
	import { accuracy, dayStreak, lastDays, totalAttempts } from '#lib/practice.js';

	let { summaries, progress }: { summaries: CourseSummaries; progress?: CourseProgress } = $props();

	const shownAreas = 5;

	let attempts = $derived(progress ? totalAttempts(progress.counts) : 0);
	let metrics = $derived([
		{
			label: 'Accuracy',
			title: 'First attempts that were correct',
			value: progress && attempts ? accuracy(progress.counts) : '–'
		},
		{ label: 'Attempts', title: 'In all tools of this course', value: attempts },
		{
			label: 'Today',
			title: 'Attempts today',
			value: progress && totalAttempts(lastDays(progress.days, 1)[0])
		},
		{
			label: 'Day streak',
			title: 'Days in a row with practice in this course',
			value: progress && dayStreak(progress.days)
		}
	]);
	let weakAreas = $derived(
		(progress?.open ?? []).flatMap(({ tool, weakAreas }) =>
			weakAreas.map((area) => ({ tool, ...area }))
		)
	);
	let hidden = $derived(weakAreas.length - shownAreas);
</script>

<Card.Root role="region" aria-label="Progress">
	<Card.Content class="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 md:grid-cols-2">
		<div class="space-y-5">
			<CourseMastery {progress} />
			<dl class="flex justify-between gap-x-2 sm:grid sm:grid-cols-4 sm:gap-x-4">
				{#each metrics as { label, title, value } (label)}
					<div {title}>
						<dt class="text-sm whitespace-nowrap text-muted-foreground">{label}</dt>
						<dd class="flex h-7 items-center text-xl font-semibold tabular-nums">
							{#if progress}{value}{:else}<Skeleton class="h-5 w-10" />{/if}
						</dd>
					</div>
				{/each}
			</dl>
		</div>

		<!-- As tall as the full list, so that nothing moves when it fills. -->
		<div class="min-h-46">
			<h2 class="font-medium">Failing topics</h2>
			{#if !progress}
				<div class="mt-2 space-y-2">
					{#each { length: 3 }, index (index)}<Skeleton class="h-5 w-4/5" />{/each}
				</div>
			{:else if weakAreas.length}
				<ul class="mt-2 space-y-1.5 text-sm">
					{#each weakAreas.slice(0, shownAreas) as { tool, kind, name, difficulty } (tool + kind + difficulty)}
						{@const Icon = tools[tool].icon}
						<li>
							<div class="flex items-center gap-2">
								<Icon class="size-4 shrink-0 text-primary" aria-hidden="true" />
								<TopicLink {tool} {kind} {name} {difficulty} course={summaries.course.slug} />
							</div>
						</li>
					{/each}
				</ul>
				{#if hidden > 0}
					<p class="mt-1.5 pl-6 text-sm text-muted-foreground">and {hidden} more</p>
				{/if}
			{:else}
				<p class="mt-1 text-sm text-muted-foreground">
					{attempts
						? 'None at the moment. Topics show up here when you fail them repeatedly.'
						: 'Topics show up here when you fail them repeatedly.'}
				</p>
			{/if}
		</div>

		<div class="border-t pt-6 md:col-span-2"><GemMap {summaries} /></div>
	</Card.Content>
</Card.Root>
