<!--
	@component
	Leads to the review of mistakes, with the number of questions that are due today.
-->
<script lang="ts">
	import HistoryIcon from '@lucide/svelte/icons/history';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';

	let { due }: { due: number } = $props();
</script>

<Button
	href={resolve('/review')}
	variant="outline"
	class={['w-14 px-0 tabular-nums sm:w-16', !due && 'text-muted-foreground']}
	aria-label="Review mistakes: {due} due today"
	title="Review mistakes"
>
	<HistoryIcon />
	{due}
</Button>
