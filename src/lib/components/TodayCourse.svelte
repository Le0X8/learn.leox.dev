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

	const shortList = 4;
	let expanded = $state(false);
	let shown = $derived(expanded ? progress.open : progress.open.slice(0, shortList));
	let hidden = $derived(progress.open.length - shown.length);
</script>

<Card.Root class="ring-2 ring-primary">
	<Card.Header>
		<Card.Description>{reason}</Card.Description>
		<Card.Title class="text-xl">
			<a
				href={resolve('/[course]', { course: course.slug })}
				lang="de"
				class="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{course.title}
			</a>
		</Card.Title>
	</Card.Header>
	<Card.Content class="space-y-5">
		<CourseMastery {progress} />

		{#if shown.length}
			<div>
				<h3 class="mb-2 font-medium">Needs practice</h3>
				<ul class="grid gap-x-8 gap-y-4 sm:grid-cols-2">
					{#each shown as { tool, weakAreas, solid, total } (tool)}
						{@const Icon = tools[tool].icon}
						{@const untried = total - solid - weakAreas.length}
						<li class="text-sm">
							<a
								href={resolve('/[course]/[tool]', { course: course.slug, tool })}
								class="flex w-fit items-center gap-2 rounded-sm text-base font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
							>
								<Icon class="size-4 shrink-0 text-primary" />
								{tools[tool].title}
							</a>
							{#if weakAreas.length}
								<ul class="mt-1 list-disc space-y-0.5 pl-10 marker:text-muted-foreground">
									{#each weakAreas as area (area)}
										<li>{area}</li>
									{/each}
								</ul>
							{/if}
							{#if untried}
								<p class="mt-0.5 pl-6 text-muted-foreground">
									{weakAreas.length ? 'and ' : ''}{untried}
									{untried === 1 ? 'topic' : 'topics'} not practiced enough yet
								</p>
							{/if}
						</li>
					{/each}
				</ul>
				{#if hidden > 0 || expanded}
					<Button
						variant="outline"
						size="sm"
						class="mt-4"
						aria-expanded={expanded}
						onclick={() => (expanded = !expanded)}
					>
						{expanded ? 'Show less' : `Show ${hidden} more`}
					</Button>
				{/if}
			</div>
		{:else}
			<p>Everything is mastered. Keep it that way with a few exercises.</p>
		{/if}
	</Card.Content>
</Card.Root>
