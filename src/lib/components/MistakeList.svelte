<!--
	@component
	Topics of the questions that went wrong in a run or a boss fight.
-->
<script lang="ts">
	import { tools } from '#lib/catalog/index.js';
	import TopicLink from '#lib/components/TopicLink.svelte';
	import type { RunQuestion } from '#lib/runs.js';

	let { mistakes }: { mistakes: readonly RunQuestion[] } = $props();
</script>

{#if mistakes.length}
	<h3 class="mt-8 text-base font-medium">Worth another look</h3>
	<ul class="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
		{#each mistakes as { tool, kind, name, difficulty }, index (index)}
			<li class="min-w-0">
				<div class="flex items-center gap-2">
					<TopicLink {tool} {kind} {name} {difficulty} />
				</div>
				<p class="truncate text-muted-foreground">{tools[tool].title}</p>
			</li>
		{/each}
	</ul>
{/if}
