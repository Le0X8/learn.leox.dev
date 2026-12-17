<!--
	@component
	A course of today with its progress: a part of the card in Today.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { tools, type Course } from '#lib/catalog/index.js';
	import CourseMastery from '#lib/components/CourseMastery.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { CourseProgress } from '#lib/course-progress.js';

	import { rememberHeight } from '#lib/reserved-height.js';

	interface Props {
		course: Course;
		progress: CourseProgress;
		/** Why the course is shown today. */
		reason: string;
	}

	let { course, progress, reason }: Props = $props();

	const shortList = 5;
	let expanded = $state(false);
	/** Failing topics first, then the tools with other topics that aren't mastered. */
	let rows = $derived([
		...progress.open.flatMap(({ tool, weakAreas }) =>
			weakAreas.map((area) => ({ tool, key: `${tool} ${area.name} ${area.difficulty}`, area }))
		),
		...progress.open
			.map(({ tool, weakAreas, left }) => ({
				tool,
				key: tool,
				left: left - weakAreas.length
			}))
			.filter(({ left }) => left > 0)
	]);
	let hidden = $derived(rows.length - shortList);
</script>

{#snippet list(shown: typeof rows, className: string)}
	<ul class={className}>
		{#each shown as row (row.key)}
			{@const { icon: Icon, title } = tools[row.tool]}
			<li class="flex h-5 items-center gap-x-2">
				<Icon class="size-4 shrink-0 text-primary" />
				<a
					href={resolve('/[course]/[tool]', { course: course.slug, tool: row.tool })}
					class="truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
				>
					{'area' in row ? row.area.name : title}
				</a>
				{#if 'area' in row}
					<DifficultyBadge difficulty={row.area.difficulty} />
					<span class="ml-auto shrink-0 pl-2 text-muted-foreground max-sm:sr-only">{title}</span>
				{:else}
					<span class="ml-auto shrink-0 pl-2 text-muted-foreground tabular-nums">
						{row.left}
						{row.left === 1 ? 'topic' : 'topics'} left
					</span>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Card.Content role="group" aria-label={course.title} class="grid gap-x-12 gap-y-6 md:grid-cols-2">
	<div>
		<p class="flex min-h-6 items-center text-muted-foreground" {@attach rememberHeight('reason')}>
			{reason}
		</p>
		<h3 class="mt-1 mb-5 text-xl leading-7 font-medium" {@attach rememberHeight('title')}>
			<a
				href={resolve('/[course]', { course: course.slug })}
				lang="de"
				class="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{course.title}
			</a>
		</h3>
		<CourseMastery {progress} />
	</div>

	{#if rows.length}
		<div class="min-w-0">
			<div class="flex h-6 items-center justify-between gap-x-4">
				<h4 class="text-base font-medium">Needs practice</h4>
				{#if hidden > 0}
					<Button
						variant="outline"
						size="xs"
						aria-expanded={expanded}
						onclick={() => (expanded = !expanded)}
					>
						{expanded ? 'Show less' : `Show ${hidden} more`}
					</Button>
				{/if}
			</div>
			{@render list(rows.slice(0, shortList), 'mt-4 space-y-2.5')}
		</div>
		{#if expanded && hidden > 0}
			<!-- Uses both columns, and leaves the button where it is. -->
			{@render list(
				rows.slice(shortList),
				'grid gap-x-12 gap-y-2.5 border-t pt-6 md:col-span-2 md:grid-cols-2'
			)}
		{/if}
	{:else}
		<p>Everything is mastered. Keep it that way with a few exercises.</p>
	{/if}
</Card.Content>
