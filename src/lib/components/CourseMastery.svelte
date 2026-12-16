<!--
	@component
	How many topics of a course are on which tier. Without `progress`, a
	skeleton of the same size.
-->
<script lang="ts">
	import type { CourseProgress } from '#lib/course-progress.js';
	import { tiers } from '#lib/mastery.js';
	import { tierStyles } from '#lib/components/tiers.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	let { progress }: { progress?: CourseProgress } = $props();

	let parts = $derived(
		tiers.map((tier) => ({ ...tierStyles[tier], count: progress?.tiers[tier] ?? 0 }))
	);
	/** Rounded down like the headline, but never 0% for something. */
	const percent = (count: number) => {
		const share = (count / (progress?.total || 1)) * 100;
		return share > 0 && share < 1 ? '<1%' : `${Math.floor(share)}%`;
	};
</script>

<div class="@container">
	<div class="flex h-8 items-baseline justify-between gap-x-4">
		{#if progress}
			<p>
				<strong class="text-2xl font-semibold tabular-nums">{progress.mastered}%</strong> mastered
			</p>
			<p
				class="text-sm text-muted-foreground"
				title="Every exercise type counts once per difficulty"
			>
				{progress.total} topics
			</p>
		{:else}
			<Skeleton class="h-6 w-32" />
			<Skeleton class="h-4 w-20" />
		{/if}
	</div>

	<div class="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-card" aria-hidden="true">
		{#each parts as { label, count, fill } (label)}
			{#if count}
				<div class={['min-w-1', fill]} style:flex-grow={count}></div>
			{/if}
		{/each}
		{#if !progress}<Skeleton class="h-full w-full" />{/if}
	</div>

	<dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 whitespace-nowrap @[26rem]:grid-cols-4">
		{#each parts as { label, Icon, count, color, title } (label)}
			<div {title}>
				<dt class="flex items-center gap-1.5 text-sm text-muted-foreground">
					<Icon class={['size-4 shrink-0', color]} aria-hidden="true" />
					{label}
				</dt>
				<dd class="flex h-6 items-baseline gap-x-1.5 tabular-nums">
					{#if progress}
						<span class="font-semibold">{count}</span>
						<span class="text-sm text-muted-foreground">({percent(count)})</span>
					{:else}
						<Skeleton class="h-5 w-14" />
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
</div>
