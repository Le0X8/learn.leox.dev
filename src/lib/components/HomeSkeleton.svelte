<!--
	@component
	Placeholder for the parts of the home page that depend on saved data, with the layout of Today,
	RecentTools and the sections below them. app.html sets the classes on the root element, so that nothing is reserved for
	sections that won't show up, and the heights of the last visit (see reserved-height.ts).
-->
<script lang="ts">
	import CourseMastery from '#lib/components/CourseMastery.svelte';
	import SectionSkeleton from '#lib/components/SectionSkeleton.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	/** Columns of the slider; shown if there are as many tools. */
	const recentCards = [
		'',
		'hidden sm:flex in-data-[recent="1"]:hidden',
		'hidden lg:flex in-data-[recent="1"]:hidden in-data-[recent="2"]:hidden'
	];
</script>

<div
	class="mb-10 hidden h-(--today-height) flex-col in-[.has-favorite-courses]:flex"
	aria-hidden="true"
>
	<div class="mb-4 flex flex-wrap items-center justify-between gap-x-4">
		<div class="gap-x-3 max-sm:contents sm:flex sm:items-baseline">
			<p class="text-2xl font-semibold tracking-tight">Today</p>
			<!-- As a line of text, it has the same height and baseline as the date. -->
			<div class="max-sm:order-last max-sm:w-full">
				<Skeleton class="inline-block h-4 w-52 align-middle" />
			</div>
		</div>
		<div class="flex shrink-0 items-center gap-2">
			<Skeleton class="h-9 w-14 sm:w-16" />
			<Skeleton class="h-9 w-21 sm:w-46" />
			<Skeleton class="size-9" />
		</div>
	</div>
	<Card.Root class="min-h-0 flex-1 ring-2 ring-primary ring-inset">
		<Card.Content
			class="grid h-(--daily-height) shrink-0 content-start gap-x-12 gap-y-6 lg:grid-cols-[20rem_minmax(0,1fr)]"
		>
			<div class="flex min-h-32 items-center gap-4 sm:gap-5">
				<Skeleton class="size-24 shrink-0 rounded-full sm:size-28" />
				<div class="w-full space-y-2">
					{#each { length: 4 }, index (index)}<Skeleton class="h-4 w-4/5" />{/each}
				</div>
			</div>
			<div>
				<Skeleton class="h-6 w-32" />
				<div class="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
					{#each { length: 6 }, index (index)}<Skeleton class="h-10 w-full" />{/each}
				</div>
			</div>
		</Card.Content>
		<hr class="mx-(--card-spacing)" />
		<Card.Content class="grid gap-x-12 gap-y-6 md:grid-cols-2">
			<div>
				<div class="flex h-(--reason-height,1.5rem) items-center">
					<Skeleton class="h-4 w-40" />
				</div>
				<Skeleton class="mt-1 mb-5 h-(--title-height,1.75rem) w-full max-w-sm" />
				<CourseMastery />
			</div>
			<div>
				<Skeleton class="h-6 w-32" />
				<div class="mt-4 space-y-2.5">
					{#each { length: 5 }, index (index)}<Skeleton class="h-5 w-full" />{/each}
				</div>
			</div>
		</Card.Content>
	</Card.Root>
	<Skeleton
		class="mt-4 h-[var(--days-height,4.875rem)] w-full shrink-0 lg:h-[var(--days-height,3.75rem)]"
	/>
</div>

<div
	class="mb-10 hidden h-(--recent-height,32rem) flex-col in-[.has-recent-tools]:flex"
	aria-hidden="true"
>
	<div class="mb-3 flex min-h-9 items-center">
		<p class="text-2xl font-semibold tracking-tight">Recently used</p>
	</div>
	<!-- The slider has the same padding around its cards. -->
	<div class="-mx-1 grid min-h-0 flex-1 gap-4 p-1 sm:grid-cols-2 lg:grid-cols-3">
		{#each recentCards as visibility, index (index)}
			<Card.Root class={visibility}>
				<Card.Header>
					<div class="flex h-5 items-center justify-between">
						<Skeleton class="h-4 w-32" />
						<Skeleton class="h-4 w-20" />
					</div>
					<Skeleton class="h-5 w-40" />
				</Card.Header>
				<Card.Content class="space-y-4">
					<div class="grid grid-cols-3 gap-x-4 gap-y-3">
						{#each { length: 6 }, metric (metric)}<Skeleton class="h-12 w-full" />{/each}
					</div>
					<Skeleton class="h-32 w-full" />
					<Skeleton class="h-20 w-full" />
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
</div>

<SectionSkeleton
	title="Bookmarked"
	class="mb-10 h-(--bookmarked-height,12rem) in-[.has-favorite-courses]:flex"
/>
<SectionSkeleton
	title="Activity"
	class="mb-10 h-(--activity-height,20rem) in-[.has-activity]:flex"
/>
