<!--
	@component
	The end of a run: result, stars, and what to practice next.
-->
<script lang="ts">
	import StarIcon from '@lucide/svelte/icons/star';
	import ZapIcon from '@lucide/svelte/icons/zap';
	import { resolve } from '$app/paths';
	import { coursesLinking, tools } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import Fireworks from '#lib/components/Fireworks.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import {
		isFlawless,
		isOverclocked,
		isSharp,
		runLength,
		runStars,
		runTypes,
		type RunQuestion,
		type RunResult
	} from '#lib/runs.js';
	import { formatDuration } from '#lib/stopwatch.js';

	let { result, mistakes }: { result: RunResult; mistakes: readonly RunQuestion[] } = $props();

	let { title } = $derived(runTypes[result.type]);
	let headline = $derived.by(() => {
		if (isOverclocked(result)) return 'Overclocked!';
		if (isFlawless(result)) return 'Flawless!';
		return isSharp(result) ? 'Razor sharp' : `${title} finished`;
	});
	let note = $derived.by(() => {
		if (isOverclocked(result))
			return 'Everything right, within the target time. All quests of today earn double stars, also those you already did.';
		if (isFlawless(result))
			return 'Everything right. Only the target time was missing for double stars on all quests of today.';
		return 'Your answers count for your topics and the daily goal.';
	});
</script>

<Card.Root role="region" aria-label="Result" class="relative">
	{#if isOverclocked(result)}<Fireworks />{/if}
	<Card.Content>
		<p class="text-muted-foreground">{title}</p>
		<h2 class="flex items-center gap-2 text-3xl font-semibold tracking-tight">
			{#if isOverclocked(result)}
				<ZapIcon class="size-7 fill-gold text-gold" aria-hidden="true" />
			{/if}
			{headline}
		</h2>
		<p class="mt-2 max-w-prose font-serif text-lg">{note}</p>
		<dl class="mt-6 flex flex-wrap gap-x-12 gap-y-4 tabular-nums">
			<div class="flex flex-col-reverse">
				<dt class="text-muted-foreground">of {runLength} correct</dt>
				<dd class="text-4xl font-semibold">{result.correct}</dd>
			</div>
			<div class="flex flex-col-reverse">
				<dt class="text-muted-foreground">of {formatDuration(result.target)} target time</dt>
				<dd class="text-4xl font-semibold">{formatDuration(result.time)}</dd>
			</div>
			<div class="flex flex-col-reverse">
				<dt class="text-muted-foreground">stars</dt>
				<dd class="flex items-center gap-2 text-4xl font-semibold">
					+{runStars(result)}
					<StarIcon class="size-7 fill-gold text-gold" aria-hidden="true" />
				</dd>
			</div>
		</dl>

		{#if mistakes.length}
			<h3 class="mt-8 text-base font-medium">Worth another look</h3>
			<ul class="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
				{#each mistakes as { tool, name, difficulty }, index (index)}
					<li class="min-w-0">
						<a
							href={resolve('/[course]/[tool]', { course: coursesLinking(tool)[0].slug, tool })}
							class="block truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
						>
							{tools[tool].title}
						</a>
						<div class="flex items-center gap-2 text-muted-foreground">
							<span class="truncate">{name}</span>
							<DifficultyBadge {difficulty} />
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</Card.Content>
</Card.Root>
