<!--
	@component
	Slider with the recently used tools: swipe, drag, or use the arrow buttons.
-->
<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import RecentToolCard from '#lib/components/RecentToolCard.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Carousel from '#lib/components/ui/carousel/index.js';
	import type { CarouselAPI } from '#lib/components/ui/carousel/context.js';
	import type { PracticeSummary } from '#lib/practice.js';
	import type { Visit } from '#lib/recents.svelte.js';

	let { visits }: { visits: (Visit & { summarize?: () => PracticeSummary })[] } = $props();

	let api = $state.raw<CarouselAPI>();
	let canScroll = $state.raw({ back: false, forward: false });

	/** The carousel's own buttons are round, and don't update when the width changes. */
	function watch(carousel: CarouselAPI | undefined) {
		api = carousel;
		if (!carousel) return;
		const update = () => {
			canScroll = { back: carousel.canScrollPrev(), forward: carousel.canScrollNext() };
		};
		carousel.on('select', update).on('reInit', update);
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
	<!-- As tall as the buttons, which only show up if there is something to scroll. -->
	<div class="mb-3 flex min-h-9 items-center justify-between gap-4">
		<h2 id="recent" class="text-2xl font-semibold tracking-tight">Recently used</h2>
		{#if canScroll.back || canScroll.forward}
			<div class="flex gap-2">
				<Button
					variant="outline"
					size="icon"
					aria-label="Previous slide"
					disabled={!canScroll.back}
					onclick={() => api?.scrollPrev()}
				>
					<ChevronLeftIcon />
				</Button>
				<Button
					variant="outline"
					size="icon"
					aria-label="Next slide"
					disabled={!canScroll.forward}
					onclick={() => api?.scrollNext()}
				>
					<ChevronRightIcon />
				</Button>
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
