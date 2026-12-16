<script lang="ts">
	import BookmarkIcon from '@lucide/svelte/icons/bookmark';
	import type { Course } from '#lib/catalog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { favorites } from '#lib/favorites.svelte.js';

	let { course }: { course: Course } = $props();

	let active = $derived(favorites.has(course.slug));
</script>

<Button
	variant="outline"
	size="icon"
	aria-label="Bookmark {course.short}"
	aria-pressed={active}
	title={active ? 'Remove bookmark' : 'Bookmark this course'}
	onclick={() => favorites.toggle(course.slug)}
>
	<BookmarkIcon class={active ? 'fill-primary text-primary' : undefined} />
</Button>
