<script lang="ts">
	import BookmarkIcon from '@lucide/svelte/icons/bookmark';
	import type { Course } from '#lib/catalog/index.js';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import { favorites } from '#lib/favorites.svelte.js';

	let { course }: { course: Course } = $props();

	let active = $derived(favorites.has(course.slug));
</script>

<Toggle
	bind:pressed={() => active, () => favorites.toggle(course.slug)}
	aria-label="Bookmark {course.short}"
	title={active ? 'Remove bookmark' : 'Bookmark this course'}
	class="data-[state=on]:bg-transparent"
>
	<BookmarkIcon class={active ? 'fill-primary text-primary' : 'text-muted-foreground'} />
</Toggle>
