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
	<Card.Root class="min-h-0 flex-1 ring-2 ring-primary">
		<Card.Header>
			<Skeleton class="h-5 w-40" />
			<Skeleton class="h-7 w-full max-w-sm" />
		</Card.Header>
		<Card.Content class="space-y-5">
			<CourseMastery />
			<div>
				<Skeleton class="mb-2 h-6 w-32" />
				<div class="grid gap-x-8 gap-y-4 sm:grid-cols-2">
					{#each { length: 4 }, index (index)}
						<div class="space-y-1.5 py-0.5">
							<Skeleton class="h-5 w-44" />
							<Skeleton class="ml-6 h-4 w-56" />
						</div>
					{/each}
				</div>
				<Skeleton class="mt-4 h-8 w-28" />
			</div>
		</Card.Content>
	</Card.Root>
	<Skeleton class="mt-3 h-13.5 w-full shrink-0" />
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
