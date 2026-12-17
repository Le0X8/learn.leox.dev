<!--
	@component
	Leads to the weekly review. Shown on the days it is for; the dot disappears once it was opened.
-->
<script lang="ts">
	import CalendarCheckIcon from '@lucide/svelte/icons/calendar-check';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { reviewedWeek } from '#lib/week.js';
	import { weeks } from '#lib/week.svelte.js';

	let { today }: { today: number } = $props();

	let isNew = $derived(weeks.seen !== reviewedWeek(today));
</script>

<Button
	href={resolve('/week')}
	variant="outline"
	class="relative max-sm:size-9 max-sm:px-0"
	aria-label="Weekly review{isNew ? ', new' : ''}"
	title="Weekly review"
>
	<CalendarCheckIcon />
	<span class="max-sm:hidden">Week</span>
	{#if isNew}<span class="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary"></span>{/if}
</Button>
