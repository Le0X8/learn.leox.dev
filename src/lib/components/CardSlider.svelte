<!--
	@component
	A section whose cards slide: swipe, drag, or use the arrow buttons.
-->
<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Carousel from '#lib/components/ui/carousel/index.js';
	import type { CarouselAPI } from '#lib/components/ui/carousel/context.js';

	interface Props {
		/** Of the heading. */
		id: string;
		title: string;
		items: readonly T[];
		/** Unique. The element with the id `<id>-<key>` names the slide. */
		key: (item: T) => string;
		card: Snippet<[T]>;
	}

	let { id, title, items, key, card }: Props = $props();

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
	aria-labelledby={id}
	opts={{ align: 'start' }}
	setApi={watch}
	class="**:data-[slot=carousel-content]:-mx-1 **:data-[slot=carousel-content]:p-1"
>
	<!-- As tall as the buttons, which only show up if there is something to scroll. -->
	<div class="mb-3 flex min-h-9 items-center justify-between gap-2">
		<h2 {id} class="text-2xl font-semibold tracking-tight max-[22rem]:text-xl">{title}</h2>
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
		{#each items as item (key(item))}
			<Carousel.Item class="sm:basis-1/2 lg:basis-1/3" aria-labelledby="{id}-{key(item)}">
				{@render card(item)}
			</Carousel.Item>
		{/each}
	</Carousel.Content>
</Carousel.Root>
