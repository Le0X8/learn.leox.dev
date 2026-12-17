<script lang="ts">
	import CardSlider from '#lib/components/CardSlider.svelte';
	import RecentToolCard from '#lib/components/RecentToolCard.svelte';
	import type { PracticeSummary } from '#lib/practice.js';
	import type { Visit } from '#lib/recents.svelte.js';

	type Recent = Visit & { summarize?: () => PracticeSummary };

	let { visits }: { visits: Recent[] } = $props();
</script>

<CardSlider id="recent" title="Recently used" items={visits} key={({ tool }: Recent) => tool}>
	{#snippet card({ tool, course, at, summarize }: Recent)}
		<RecentToolCard {tool} {course} {at} summary={summarize?.()} />
	{/snippet}
</CardSlider>
