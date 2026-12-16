<!--
	@component
	Slider with the recently used tools: swipe, drag, or use the arrow buttons.
-->
<script lang="ts">
	import RecentToolCard from '#lib/components/RecentToolCard.svelte';
	import * as Carousel from '#lib/components/ui/carousel/index.js';
	import type { CarouselAPI } from '#lib/components/ui/carousel/context.js';
	import type { PracticeSummary } from '#lib/practice.js';
	import type { Visit } from '#lib/recents.svelte.js';

	let { visits }: { visits: (Visit & { summarize?: () => PracticeSummary })[] } = $props();

	let canScroll = $state.raw({ back: false, forward: false });

	/** The component only updates its buttons when scrolling, not when the width changes. */
	function watch(api: CarouselAPI | undefined) {
		if (!api) return;
		const update = () => {
			canScroll = { back: api.canScrollPrev(), forward: api.canScrollNext() };
		};
		api.on('select', update).on('reInit', update);
		update();
	}
</script>

<!-- The padding keeps the outlines of the cards from being cut off. -->
<Carousel.Root
	aria-labelledby="recent"
	opts={{ align: 'start' }}
	setApi={watch}
	class="**:data-[slot=carousel-content]:-mx-1 **:data-[slot=carousel-content]:p-1"
>
	<div class="mb-3 flex items-center justify-between gap-4">
		<h2 id="recent" class="text-2xl font-semibold tracking-tight">Recently used</h2>
		{#if canScroll.back || canScroll.forward}
			<div class="flex gap-2">
				<Carousel.Previous class="static my-0" disabled={!canScroll.back} />
				<Carousel.Next class="static my-0" disabled={!canScroll.forward} />
			</div>
		{/if}
	</div>
	<Carousel.Content>
		{#each visits as { tool, course, at, summarize } (tool)}
			<Carousel.Item class="sm:basis-1/2 lg:basis-1/3" aria-labelledby="recent-{tool}">
				<RecentToolCard {tool} {course} {at} summary={summarize?.()} />
			</Carousel.Item>
		{/each}
	</Carousel.Content>
</Carousel.Root>
