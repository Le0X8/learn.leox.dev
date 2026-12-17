<!--
	@component
	Shown until the settings are loaded and an exercise can be picked. Same columns as
	`TrainerPage`, with the heights of the last visit.
-->
<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
</script>

<div
	role="status"
	aria-label="Loading"
	class="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]"
>
	<div>
		<div class="h-[var(--banner-height,0px)]"></div>
		<!-- If the exercise will be a new one, its height is unknown, so the card fades out, and what follows starts below the screen. -->
		<Card.Root
			class="h-[var(--exercise-height,100svh)] not-in-[.has-exercise]:mask-b-from-10% not-in-[.has-exercise]:mask-b-to-50%"
		>
			<Card.Header class="gap-3">
				<Skeleton class="h-6 w-11/12" />
				<Skeleton class="h-6 w-2/3" />
			</Card.Header>
			<Card.Content class="space-y-6">
				<div class="space-y-2">
					{#each { length: 4 }, index (index)}<Skeleton class="h-10 w-full max-w-prose" />{/each}
				</div>
				<div class="flex gap-2">
					<Skeleton class="h-9 w-20" />
					<Skeleton class="h-9 w-32" />
				</div>
			</Card.Content>
		</Card.Root>
		<div class="h-[var(--reference-height,0px)]"></div>
	</div>

	<div class="h-(--sidebar-height) space-y-8 overflow-hidden">
		<Skeleton class="h-(--metrics-height,3rem) w-full" />
		<div>
			<Skeleton class="h-5 w-24" />
			<Skeleton class="mt-3 h-9 w-full" />
			<Skeleton class="mt-3 h-5 w-full" />
		</div>
		<div class="space-y-4">
			<Skeleton class="h-5 w-24" />
			<Skeleton class="h-56 w-full" />
			{#each { length: 5 }, index (index)}<Skeleton class="h-18 w-full" />{/each}
		</div>
	</div>
</div>
