<!--
	@component
	The runs of today with their results, for the home page.
-->
<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import LockIcon from '@lucide/svelte/icons/lock';
	import ZapIcon from '@lucide/svelte/icons/zap';
	import { resolve } from '$app/paths';
	import { runIcons } from '#lib/components/run-icons.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { isOverclocked, runLength, runTypes, type RunType } from '#lib/runs.js';
	import { runs } from '#lib/runs.svelte.js';
	import { formatDuration } from '#lib/stopwatch.js';

	let { today, types }: { today: number; types: readonly RunType[] } = $props();

	let next = $derived(types.find((type) => !runs.result(today, type)));
</script>

<div class="flex items-center justify-between gap-x-4">
	<h3 class="text-base font-medium">{types.length > 1 ? 'Runs of the day' : 'Daily run'}</h3>
	{#if next}
		<Button href={resolve('/run')} size="sm">
			{types.length > 1 ? `Start ${runTypes[next].title.toLowerCase()}` : 'Start'}
		</Button>
	{/if}
</div>
<ul class="mt-3 space-y-2">
	{#each types as type (type)}
		{@const result = runs.result(today, type)}
		{@const locked = !result && type !== next}
		{@const Icon = result
			? isOverclocked(result)
				? ZapIcon
				: CircleCheckIcon
			: locked
				? LockIcon
				: runIcons[type]}
		<li class="flex items-start gap-x-2.5">
			<Icon
				class={['mt-0.5 size-4 shrink-0', locked ? 'text-muted-foreground' : 'text-primary']}
				aria-hidden="true"
			/>
			<div class="min-w-0">
				<p class="leading-5 font-medium">{runTypes[type].title}</p>
				<p class="text-muted-foreground tabular-nums">
					{#if result}
						{result.correct} of {runLength} correct in {formatDuration(result.time)}
					{:else if locked}
						Comes after the one before
					{:else}
						{runLength} questions in one go
					{/if}
				</p>
			</div>
		</li>
	{/each}
</ul>
