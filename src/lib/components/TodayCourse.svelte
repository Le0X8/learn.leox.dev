<script lang="ts">
	import { resolve } from '$app/paths';
	import { tools, type Course } from '#lib/catalog/index.js';
	import CourseMastery from '#lib/components/CourseMastery.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { CourseProgress } from '#lib/course-progress.js';

	interface Props {
		course: Course;
		progress: CourseProgress;
		/** Why the course is shown today. */
		reason: string;
	}

	let { course, progress, reason }: Props = $props();

	const shortList = 5;
	let expanded = $state(false);
	let shown = $derived(expanded ? progress.open : progress.open.slice(0, shortList));
	let hidden = $derived(progress.open.length - shown.length);
</script>

<Card.Root size="sm" class="ring-2 ring-primary">
	<Card.Content class="grid gap-x-10 gap-y-4 md:grid-cols-2">
		<div>
			<p class="text-muted-foreground">{reason}</p>
			<h3 class="mb-1 text-lg leading-snug font-medium">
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

		{#if shown.length}
			<div class="min-w-0">
				<div class="flex h-6 items-center justify-between gap-x-4">
					<h4 class="font-medium">Needs practice</h4>
					{#if hidden > 0 || expanded}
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
				<ul class="mt-2 space-y-1.5">
					{#each shown as { tool, weakAreas, solid, total } (tool)}
						{@const Icon = tools[tool].icon}
						{@const left = total - solid}
						<li class="flex items-start gap-x-2">
							<Icon class="mt-0.5 size-4 shrink-0 text-primary" />
							<!-- One line per tool; the full list of topics shows up when expanded. -->
							<p class={['min-w-0 flex-1', !expanded && 'truncate']} title={weakAreas.join(', ')}>
								<a
									href={resolve('/[course]/[tool]', { course: course.slug, tool })}
									class="font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
								>
									{tools[tool].title}
								</a>
								<span class="ml-1 text-muted-foreground">{weakAreas.join(', ')}</span>
							</p>
							<span class="shrink-0 text-muted-foreground tabular-nums" title="Not mastered yet">
								{left}
								{left === 1 ? 'topic' : 'topics'} left
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p>Everything is mastered. Keep it that way with a few exercises.</p>
		{/if}
	</Card.Content>
</Card.Root>
