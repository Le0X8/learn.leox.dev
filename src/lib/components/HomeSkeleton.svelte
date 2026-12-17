<!--
	@component
	Placeholder for the parts of the home page that depend on saved data, with the layout of Today,
	RecentTools and the sections below them. app.html sets the classes on the root element, so that nothing is reserved for
	sections that won't show up, and the heights of the last visit (see reserved-height.ts).
-->
<script lang="ts">
	import { courses } from '#lib/catalog/index.js';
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
			<div class="flex min-h-34 items-center gap-4 sm:min-h-32 sm:gap-5">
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
				<div class="flex h-(--reason-height) min-h-6 items-center">
					<Skeleton class="hidden h-4 w-40 in-[.has-schedule]:block" />
					<!-- Invisible text wraps like the one it stands for. -->
					<div class="w-fit animate-pulse rounded-md bg-muted in-[.has-schedule]:hidden">
						<p class="invisible">Nothing planned: this has the most left to master</p>
					</div>
				</div>
				<div class="mt-1 mb-5 h-(--title-height) text-xl leading-7 font-medium">
					{#each courses as { slug, title } (slug)}
						<div
							class="w-fit animate-pulse rounded-md bg-muted"
							style="display: var(--first-{slug}, none)"
						>
							<p class="invisible">{title}</p>
						</div>
					{/each}
				</div>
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
		class="mt-4 hidden h-[var(--days-height,4.625rem)] w-full shrink-0 in-[.has-schedule]:block sm:h-[var(--days-height,4.875rem)] lg:h-[var(--days-height,3.75rem)]"
	/>
	<Skeleton
		class="mt-4 h-[var(--days-height,2.5rem)] w-full max-w-md shrink-0 in-[.has-schedule]:hidden sm:h-[var(--days-height,1.25rem)]"
	/>
</div>

<div
	class="mb-10 hidden h-(--recent-height,39.6rem) flex-col in-[.has-recent-tools]:flex"
	aria-hidden="true"
>
	<div class="mb-3 flex min-h-9 items-center">
		<p class="text-2xl font-semibold tracking-tight max-[22rem]:text-xl">Recently used</p>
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
	class="mb-10 h-(--bookmarked-height,14rem) in-[.has-favorite-courses]:flex"
/>
<SectionSkeleton
	title="Activity"
	headingClass=""
	class="mb-10 h-[var(--activity-height,31.625rem)] in-[.has-activity]:flex sm:h-[var(--activity-height,25rem)] xl:h-[var(--activity-height,17.5rem)]"
/>
