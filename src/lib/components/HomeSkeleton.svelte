<!--
	@component
	Placeholder for the parts of the home page that depend on saved data. The classes on the root
	element are set in app.html, so that nothing is reserved for sections that won't show up.
-->
<script lang="ts">
	import CourseMastery from '#lib/components/CourseMastery.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
</script>

<div
	class="mb-10 hidden h-(--today-height) flex-col in-[.has-favorite-courses]:flex"
	aria-hidden="true"
>
	<div class="mb-4 flex items-center justify-between gap-x-4">
		<div class="flex flex-wrap items-baseline gap-x-3">
			<p class="text-2xl font-semibold tracking-tight">Today</p>
			<Skeleton class="h-6 w-52 max-sm:basis-full" />
		</div>
		<Skeleton class="size-9 shrink-0" />
	</div>
	<Card.Root class="mb-4 shrink-0">
		<Card.Content class="grid gap-x-12 gap-y-6 md:grid-cols-2">
			<div class="flex h-32 items-center gap-4 sm:gap-5">
				<Skeleton class="size-24 shrink-0 rounded-full sm:size-28" />
				<div class="w-full space-y-2">
					{#each { length: 3 }, index (index)}<Skeleton class="h-5 w-4/5" />{/each}
				</div>
			</div>
			<div>
				<Skeleton class="h-8 w-full" />
				<Skeleton class="mt-3 h-10 w-full" />
			</div>
			<div class="md:col-span-2">
				<Skeleton class="h-6 w-32" />
				<div class="mt-3 grid gap-x-12 gap-y-2 sm:grid-cols-2">
					{#each { length: 6 }, index (index)}<Skeleton class="h-10 w-full" />{/each}
				</div>
			</div>
		</Card.Content>
	</Card.Root>
	<Card.Root class="min-h-0 flex-1 ring-2 ring-primary ring-inset">
		<Card.Content class="grid gap-x-12 gap-y-6 md:grid-cols-2">
			<div>
				<Skeleton class="my-0.5 h-5 w-40" />
				<Skeleton class="mt-1 mb-5 h-7 w-full max-w-sm" />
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
	<Skeleton class="mt-4 h-19.5 w-full shrink-0 lg:h-15" />
</div>

<div
	class="mb-10 hidden h-(--recent-height,28rem) flex-col in-[.has-recent-tools]:flex"
	aria-hidden="true"
>
	<p class="mb-3 text-2xl font-semibold tracking-tight">Recently used</p>
	<div class="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
		<Skeleton class="h-full rounded-xl" />
		<Skeleton class="hidden h-full rounded-xl sm:block" />
		<Skeleton class="hidden h-full rounded-xl lg:block" />
	</div>
</div>
