<!--
	@component
	Leads to the runs of today. The bar has one part for each of them: three while training for an exam.
-->
<script lang="ts">
	import FlagIcon from '@lucide/svelte/icons/flag';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { isOverclocked, runLength, runTypes, type RunType } from '#lib/runs.js';
	import { runs } from '#lib/runs.svelte.js';

	let { today, types }: { today: number; types: readonly RunType[] } = $props();

	let parts = $derived(types.map((type) => ({ type, result: runs.result(today, type) })));
	let done = $derived(parts.filter(({ result }) => result).length);
	let name = $derived(types.length > 1 ? 'Daily runs' : 'Daily run');
	let title = $derived(
		parts
			.map(
				({ type, result }) =>
					`${runTypes[type].title}: ${result ? `${result.correct} of ${runLength} correct` : 'not done yet'}`
			)
			.join('\n')
	);
</script>

<Button
	href={resolve('/run')}
	variant="outline"
	{title}
	aria-label="{name}: {done} of {types.length} done"
>
	<FlagIcon />
	<span class="max-sm:hidden">{name}</span>
	<span class="flex w-14 gap-1 sm:w-18">
		{#each parts as { type, result } (type)}
			<span
				class={[
					'h-2 flex-1 rounded-full',
					!result ? 'bg-border' : isOverclocked(result) ? 'bg-gold' : 'bg-primary'
				]}
			></span>
		{/each}
	</span>
</Button>
