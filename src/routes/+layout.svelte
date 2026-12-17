<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import cascadiaCode from '@fontsource-variable/cascadia-code/files/cascadia-code-latin-wght-normal.woff2?url';
	import crimsonPro from '@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-normal.woff2?url';
	import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
	import HouseIcon from '@lucide/svelte/icons/house';
	import TrophyIcon from '@lucide/svelte/icons/trophy';
	import { ModeWatcher } from 'mode-watcher';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { achievements } from '#lib/achievements.svelte.js';
	import favicon from '#lib/assets/favicon.svg';
	import { courses } from '#lib/catalog/index.js';
	import DataControls from '#lib/components/DataControls.svelte';
	import ModeMenu from '#lib/components/ModeMenu.svelte';
	import * as Breadcrumb from '#lib/components/ui/breadcrumb/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { habit } from '#lib/habit.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { sync } from '#lib/sync.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let course = $derived(page.params.course);
	/** The last part of the path inside a course. */
	let tool = $derived(
		page.route.id === '/[course]/exam'
			? 'exam'
			: page.route.id === '/[course]/boss'
				? 'boss'
				: page.params.tool
	);
	let onAchievements = $derived(page.route.id === '/achievements');
	/** Pages next to the courses. */
	let section = $derived(
		['/achievements', '/run', '/review'].find((route) => route === page.route.id)?.slice(1)
	);

	onMount(() => {
		saved.load();
		habit.settle();
		return sync.start();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<!-- Otherwise, they are only found in the CSS, and text moves when they replace the fallback. -->
	{#each [inter, crimsonPro, cascadiaCode] as font (font)}
		<link rel="preload" href={font} as="font" type="font/woff2" crossorigin="anonymous" />
	{/each}
</svelte:head>

{#snippet home()}
	<HouseIcon class="mr-1 size-4 shrink-0" aria-hidden="true" />
	<span class="truncate">{page.url.host}</span>
{/snippet}

<!-- The page may stay open overnight. -->
<svelte:document onvisibilitychange={() => saved.ready && habit.settle()} />

<!-- Follows the system's light or dark mode unless the user picks one with ModeMenu. -->
<ModeWatcher />
<Toaster />

<header class="border-b bg-card">
	<div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-x-4 px-4 sm:px-6">
		<!-- On narrow screens, the host is cut off first. -->
		<Breadcrumb.Root aria-label="Path" class="min-w-0 font-mono">
			<Breadcrumb.List class="flex-nowrap whitespace-nowrap">
				<Breadcrumb.Item class="min-w-0">
					{#if course || section}
						<Breadcrumb.Link
							href={resolve('/')}
							aria-label="All courses"
							class="flex min-w-0 items-center gap-1.5 px-1 py-1.5"
						>
							{@render home()}
						</Breadcrumb.Link>
					{:else}
						<Breadcrumb.Page class="flex min-w-0 items-center gap-1.5 px-1 py-1.5">
							{@render home()}
						</Breadcrumb.Page>
					{/if}
				</Breadcrumb.Item>
				{#if section}
					<Breadcrumb.Separator>/</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page class="px-1 py-1.5">{section}</Breadcrumb.Page>
					</Breadcrumb.Item>
				{/if}
				{#if course}
					<Breadcrumb.Separator>/</Breadcrumb.Separator>
					<Breadcrumb.Item>
						{#if tool}
							<Breadcrumb.Link href={resolve('/[course]', { course })} class="px-1 py-1.5">
								{course}
							</Breadcrumb.Link>
						{:else}
							<Breadcrumb.Page class="px-1 py-1.5">{course}</Breadcrumb.Page>
						{/if}
					</Breadcrumb.Item>
				{/if}
				{#if tool}
					<Breadcrumb.Separator>/</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page class="px-1 py-1.5">{tool}</Breadcrumb.Page>
					</Breadcrumb.Item>
				{/if}
			</Breadcrumb.List>
		</Breadcrumb.Root>

		<div class="flex shrink-0 items-center gap-1">
			{#if !saved.ready || favorites.courses.length}
				<!-- Until the bookmarks are loaded, app.html decides which links are visible. -->
				<nav
					aria-label="Bookmarked courses"
					class={[
						'items-center gap-1',
						saved.ready
							? ['sm:flex', tool ? 'hidden' : 'flex']
							: [
									'hidden sm:in-[.has-favorite-courses]:flex',
									!tool && 'in-[.has-favorite-courses]:flex'
								]
					]}
				>
					{#each saved.ready ? favorites.courses : courses as favorite (favorite.slug)}
						<Button
							href={resolve('/[course]', { course: favorite.slug })}
							variant={favorite.slug === course ? 'secondary' : 'ghost'}
							title={favorite.title}
							style={saved.ready ? undefined : `display: var(--bookmark-${favorite.slug}, none)`}
						>
							{favorite.short}
						</Button>
					{/each}
				</nav>
			{/if}
			<Button
				href={resolve('/achievements')}
				variant={onAchievements ? 'secondary' : 'ghost'}
				size="icon"
				class="relative"
				aria-label="Achievements"
				title="Achievements"
			>
				<TrophyIcon />
				{#if achievements.unseen.length}
					<span class="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary">
						<span class="sr-only">New ones</span>
					</span>
				{/if}
			</Button>
			<ModeMenu />
		</div>
	</div>
</header>

<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
	{@render children()}
</main>

<footer class="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
	<Separator class="mb-4" />
	<DataControls />
</footer>
