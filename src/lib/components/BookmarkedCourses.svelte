<!--
	@component
	The bookmarked courses with their progress, as a slider of low cards.
-->
<script lang="ts">
	import { capitalizedExam } from '#lib/catalog/index.js';
	import { resolve } from '$app/paths';
	import CardSlider from '#lib/components/CardSlider.svelte';
	import { tierStyles } from '#lib/components/tiers.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { courseProgress, type CourseSummaries } from '#lib/course-progress.js';
	import { tiers } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import { schedule } from '#lib/schedule.svelte.js';

	let { summaries }: { summaries: CourseSummaries[] } = $props();

	const today = currentDay();
	function examNote(slug: string) {
		const exam = schedule.current.exams.find(({ course }) => course === slug)?.day;
		if (exam === undefined || exam < today) return undefined;
		const name = capitalizedExam(slug);
		if (exam === today) return `${name} today`;
		return exam - today === 1 ? `${name} tomorrow` : `${name} in ${exam - today} days`;
	}
</script>

<CardSlider
	id="bookmarked"
	title="Bookmarked"
	items={summaries}
	key={({ course }: CourseSummaries) => course.slug}
>
	{#snippet card(entry: CourseSummaries)}
		{@const { course } = entry}
		{@const progress = courseProgress(entry)}
		<a
			href={resolve('/[course]', { course: course.slug })}
			aria-labelledby="bookmarked-{course.slug}"
			class="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<Card.Root class="h-full transition-colors group-hover:bg-muted/50">
				<Card.Header>
					<Card.Description class="flex justify-between gap-x-4">
						<span class="font-mono">{course.slug}/</span>
						<span>{examNote(course.slug)}</span>
					</Card.Description>
					<Card.Title id="bookmarked-{course.slug}" lang="de">{course.title}</Card.Title>
				</Card.Header>
				<Card.Content class="mt-auto">
					<div class="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
						{#each tiers as tier (tier)}
							{#if progress.tiers[tier]}
								<div
									class={['min-w-1', tierStyles[tier].fill]}
									style:flex-grow={progress.tiers[tier]}
								></div>
							{/if}
						{/each}
					</div>
					<p class="mt-2 text-muted-foreground tabular-nums">
						{progress.mastered}% of {progress.total} topics mastered
					</p>
				</Card.Content>
			</Card.Root>
		</a>
	{/snippet}
</CardSlider>
