<script lang="ts">
	import { untrack } from 'svelte';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import { resolve } from '$app/paths';
	import { achievements } from '#lib/achievements.svelte.js';
	import { courses, courseTools } from '#lib/catalog/index.js';
	import Activity from '#lib/components/Activity.svelte';
	import BookmarkButton from '#lib/components/BookmarkButton.svelte';
	import BookmarkedCourses from '#lib/components/BookmarkedCourses.svelte';
	import HomeSkeleton from '#lib/components/HomeSkeleton.svelte';
	import RecentAchievements from '#lib/components/RecentAchievements.svelte';
	import SectionSkeleton from '#lib/components/SectionSkeleton.svelte';
	import RecentTools from '#lib/components/RecentTools.svelte';
	import Today from '#lib/components/Today.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { totalAttempts } from '#lib/practice.js';
	import { recentTools } from '#lib/recents.svelte.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	$effect(() => {
		if (saved.ready) untrack(() => achievements.update(data.summaries));
	});

	let bookmarked = $derived(data.summaries.filter(({ course }) => favorites.has(course.slug)));
	const shownAchievements = 12;
	let reached = $derived(saved.ready ? achievements.recent.slice(0, shownAchievements) : []);
	let recent = $derived(
		recentTools()
			.map((visit) => ({
				...visit,
				summarize: data.summaries
					.flatMap(({ tools }) => tools)
					.find(({ tool }) => tool === visit.tool)?.summarize
			}))
			// Older versions also stored tools that were only opened.
			.filter(({ summarize }) => !summarize || totalAttempts(summarize().counts) > 0)
	);
</script>

<svelte:head>
	<title>Courses · zufaulzumlernen</title>
</svelte:head>

<h1 class="sr-only">zufaulzumlernen</h1>

{#if !saved.ready}
	<HomeSkeleton />
{:else}
	{#if bookmarked.length}
		<div class="mb-10" {@attach rememberHeight('today')}><Today summaries={bookmarked} /></div>
	{/if}
	{#if recent.length}
		<div class="mb-10" {@attach rememberHeight('recent')}><RecentTools visits={recent} /></div>
	{/if}
	{#if bookmarked.length}
		<div class="mb-10" {@attach rememberHeight('bookmarked')}>
			<BookmarkedCourses summaries={bookmarked} />
		</div>
	{/if}
	{#if Object.keys(habit.counts).length}
		<div class="mb-10" {@attach rememberHeight('activity')}>
			<Activity summaries={data.summaries} />
		</div>
	{/if}
{/if}

<h2 class="text-2xl font-semibold tracking-tight">Courses</h2>
<p class="mt-1 text-muted-foreground">
	Bookmark a course to keep it in the top bar and to plan when to learn it.
</p>

<Item.Group class="mt-4 gap-2">
	{#each courses as course (course.slug)}
		{@const count = courseTools(course).length}
		<Item.Root
			variant="outline"
			role="listitem"
			class="relative flex-nowrap hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50"
		>
			<Item.Media variant="icon" class="h-6 translate-y-0!">
				<FolderIcon class="text-primary" />
			</Item.Media>
			<Item.Content>
				<Item.Title class="text-base">
					<!-- The link covers the whole row; the bookmark sits above it. -->
					<a
						href={resolve('/[course]', { course: course.slug })}
						class="outline-none after:absolute after:inset-0"
					>
						<span class="font-mono text-primary">{course.slug}/</span>
						<!-- On phones, the title starts on a line of its own. -->
						<span class="mx-1 text-muted-foreground max-sm:hidden" aria-hidden="true">&bull;</span>
						<span lang="de" class="max-sm:block">{course.title}</span>
					</a>
				</Item.Title>
				<Item.Description>{course.titleEn}</Item.Description>
			</Item.Content>
			<Item.Actions>
				<Badge variant="secondary">{count} {count === 1 ? 'tool' : 'tools'}</Badge>
				<div class="relative z-10"><BookmarkButton {course} /></div>
			</Item.Actions>
		</Item.Root>
	{/each}
</Item.Group>

{#if !saved.ready}
	<SectionSkeleton
		title="Recent achievements"
		class="mt-10 h-(--achieved-height,10rem) in-[.has-achievements]:flex"
	/>
{:else if reached.length}
	<div class="mt-10" {@attach rememberHeight('achieved')}><RecentAchievements {reached} /></div>
{/if}
