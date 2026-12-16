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
	<div class="mb-3 flex items-baseline gap-x-3">
		<p class="text-2xl font-semibold tracking-tight">Today</p>
		<Skeleton class="h-5 w-52" />
	</div>
	<Card.Root size="sm" class="min-h-0 flex-1 ring-2 ring-primary">
		<Card.Content class="grid gap-x-10 gap-y-4 md:grid-cols-2">
			<div>
				<Skeleton class="h-5 w-40" />
				<Skeleton class="mt-1 mb-2 h-5 w-full max-w-72" />
				<CourseMastery />
			</div>
			<div>
				<Skeleton class="h-6 w-32" />
				<div class="mt-2 space-y-1.5">
					{#each { length: 5 }, index (index)}<Skeleton class="h-5 w-full" />{/each}
				</div>
			</div>
		</Card.Content>
	</Card.Root>
	<Skeleton class="mt-3 h-12.5 w-full shrink-0 lg:h-7.5" />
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
