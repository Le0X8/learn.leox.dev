<!--
	@component
	The end of a boss fight.
-->
<script lang="ts">
	import Fireworks from '#lib/components/Fireworks.svelte';
	import MistakeList from '#lib/components/MistakeList.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { BossSession } from '#lib/boss-session.svelte.js';
	import { formatDuration } from '#lib/stopwatch.js';

	let { session, name }: { session: BossSession; name: string } = $props();

	let { won, correct, health, timeUp, limit, mistakes, result } = $derived(session);
	let note = $derived.by(() => {
		if (won)
			return result.rank === 'diamond'
				? 'There is no stronger version of this boss. You can still beat it again on another day.'
				: 'It comes back stronger tomorrow.';
		return timeUp
			? 'The time ran out. You can try again right away, or practice the topics first.'
			: 'Too many mistakes. You can try again right away, or practice the topics first.';
	});
</script>

<Card.Root role="region" aria-label="Result" class="relative">
	{#if won}<Fireworks />{/if}
	<Card.Content>
		<h2 class="text-3xl font-semibold tracking-tight">
			{won ? `${name} is defeated!` : `${name} got away`}
		</h2>
		<p class="mt-2 max-w-prose font-serif text-lg">{note}</p>
		<dl class="mt-6 flex flex-wrap gap-x-12 gap-y-4 tabular-nums">
			<div class="flex flex-col-reverse">
				<dt class="text-muted-foreground">of {health} hits</dt>
				<dd class="text-4xl font-semibold">{correct}</dd>
			</div>
			<div class="flex flex-col-reverse">
				<dt class="text-muted-foreground">of {formatDuration(limit)}</dt>
				<dd class="text-4xl font-semibold">{formatDuration(result.time)}</dd>
			</div>
		</dl>
		<MistakeList {mistakes} />
	</Card.Content>
</Card.Root>
