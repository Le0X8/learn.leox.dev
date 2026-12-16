<script lang="ts">
	import StarIcon from '@lucide/svelte/icons/star';
	import type { Course } from '#lib/catalog/index.js';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import { favorites } from '#lib/favorites.svelte.js';

	let { course }: { course: Course } = $props();

	let active = $derived(favorites.has(course.slug));
</script>

<Toggle
	bind:pressed={() => active, () => favorites.toggle(course.slug)}
	aria-label="Favorite {course.short}"
	title={active ? 'Remove from favorites' : 'Add to favorites'}
	class="data-[state=on]:bg-transparent"
>
	<StarIcon class={active ? 'fill-primary text-primary' : 'text-muted-foreground'} />
</Toggle>
