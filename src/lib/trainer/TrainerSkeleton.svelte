<!--
	@component
	Shown until the settings are loaded and an exercise can be picked. Same columns as `Trainer`.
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
	<Card.Root>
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

	<div class="space-y-8">
		<Skeleton class="h-28 w-full" />
		<Skeleton class="h-20 w-full" />
		<div class="space-y-4">
			{#each { length: 5 }, index (index)}<Skeleton class="h-12 w-full" />{/each}
		</div>
	</div>
</div>
