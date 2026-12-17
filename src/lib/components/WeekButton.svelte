<!--
	@component
	Opens the details of the week in the calendar below. Shown on the days they are for; the dot disappears once
	they were opened.
-->
<script lang="ts">
	import CalendarCheckIcon from '@lucide/svelte/icons/calendar-check';
	import { Button } from '#lib/components/ui/button/index.js';
	import { reviewedWeek } from '#lib/week.js';
	import { weeks } from '#lib/week.svelte.js';

	let { today }: { today: number } = $props();

	let isNew = $derived(weeks.seen !== reviewedWeek(today));

	function open() {
		const week = reviewedWeek(today);
		weeks.opened = week;
		weeks.see(week);
		document.getElementById('activity')?.closest('section')?.scrollIntoView({ behavior: 'smooth' });
	}
</script>

<Button
	onclick={open}
	variant="outline"
	class="relative max-sm:size-9 max-sm:px-0"
	aria-label="Weekly review{isNew ? ', new' : ''}"
	title="Weekly review"
>
	<CalendarCheckIcon />
	<span class="max-sm:hidden">Week</span>
	{#if isNew}<span class="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary"></span>{/if}
</Button>
