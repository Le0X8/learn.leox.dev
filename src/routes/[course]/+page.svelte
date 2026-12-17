<script lang="ts">
	import ClipboardPenIcon from '@lucide/svelte/icons/clipboard-pen';
	import FolderOpenIcon from '@lucide/svelte/icons/folder-open';
	import { resolve } from '$app/paths';
	import { coursesLinking, tools } from '#lib/catalog/index.js';
	import CourseOverview from '#lib/components/CourseOverview.svelte';
	import CourseSchedule from '#lib/components/CourseSchedule.svelte';
	import ExamCountdown from '#lib/components/ExamCountdown.svelte';
	import BookmarkButton from '#lib/components/BookmarkButton.svelte';
	import RandomToolButton from '#lib/components/RandomToolButton.svelte';
	import ToolStats from '#lib/components/ToolStats.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { courseProgress } from '#lib/course-progress.js';
	import { saved } from '#lib/persisted.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let course = $derived(data.course);
	let progress = $derived(saved.ready ? courseProgress({ tools: data.tools }) : undefined);
	let openTools = $derived(
		(progress?.open ?? []).map(({ tool }) => ({ course: course.slug, tool }))
	);
	let summarize = $derived(new Map(data.tools.map((entry) => [entry.tool, entry.summarize])));
</script>

<svelte:head>
	<title>{course.short} · zufaulzumlernen</title>
</svelte:head>

<div class="flex items-start justify-between gap-4">
	<div>
		<h1 lang="de" class="text-2xl font-semibold tracking-tight text-balance">{course.title}</h1>
		<p class="mt-1 text-muted-foreground">{course.titleEn}</p>
	</div>
	<div class="flex shrink-0 gap-2">
		{#if !course.presentation}<Button
				href={resolve('/[course]/exam', { course: course.slug })}
				variant="outline"
				class="max-sm:size-9 max-sm:px-0"
				aria-label="Mock exam"
				title="Mock exam"
			>
				<ClipboardPenIcon />
				<span class="max-sm:hidden">Mock exam</span>
			</Button>{/if}
		<RandomToolButton tools={openTools} />
		<BookmarkButton {course} />
	</div>
</div>

<div class="mt-6 space-y-4">
	<ExamCountdown {course} {progress} />
	<CourseOverview summaries={data} {progress} />
	<CourseSchedule {course} />
</div>

{#each course.groups as group (group.slug)}
	<section class="mt-8" aria-labelledby="group-{group.slug}">
		<h2 id="group-{group.slug}" class="flex flex-wrap items-center gap-x-3">
			<FolderOpenIcon class="-mr-1 size-4 text-primary" aria-hidden="true" />
			<span class="font-mono font-semibold">{group.slug}/</span>
			<span lang="de" class="text-sm text-muted-foreground">{group.title}</span>
		</h2>
		<Item.Group class="mt-3 gap-2">
			{#each group.tools as slug (slug)}
				{@const Icon = tools[slug].icon}
				{@const summary = summarize.get(slug)?.()}
				{@const others = coursesLinking(slug).filter((other) => other.slug !== course.slug)}
				<div role="listitem">
					<Item.Root variant="outline">
						{#snippet child({ props })}
							<a href={resolve('/[course]/[tool]', { course: course.slug, tool: slug })} {...props}>
								<!-- As tall as the line of the title, to center the icon on it. -->
								<Item.Media variant="icon" class="h-6 translate-y-0! px-1">
									<Icon class="text-primary" />
								</Item.Media>
								<Item.Content>
									<Item.Title class="flex-wrap gap-x-3 text-base">
										<span>
											<span class="font-mono text-primary">{slug}</span>
											<span class="mx-1 text-muted-foreground" aria-hidden="true">&bull;</span>
											{tools[slug].title}
										</span>
										{#if others.length}
											<Badge variant="secondary">
												Also in {others.map((other) => other.short).join(', ')}
											</Badge>
										{/if}
									</Item.Title>
									<Item.Description class="font-serif text-base">
										{tools[slug].description}
									</Item.Description>
								</Item.Content>
								{#if summary}
									<!-- Below the text on phones, aligned with it. -->
									<Item.Actions class="w-full pl-9.5 sm:w-auto sm:pl-0">
										{#if saved.ready}
											<ToolStats {summary} />
										{:else}
											<Skeleton class="h-11 w-full sm:w-64" />
										{/if}
									</Item.Actions>
								{/if}
							</a>
						{/snippet}
					</Item.Root>
				</div>
			{/each}
		</Item.Group>
	</section>
{/each}
