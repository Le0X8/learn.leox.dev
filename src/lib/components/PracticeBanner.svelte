<!--
	@component
	Above an exercise: what the tool asks for at the moment, if it isn't everything.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';

	interface Props {
		label: string;
		icon: Snippet;
		title: string;
		text: string;
		closeLabel: string;
		onclose: () => void;
	}

	let { label, icon, title, text, closeLabel, onclose }: Props = $props();
</script>

<section
	aria-label={label}
	class="flex items-center gap-3 rounded-xl border bg-card py-2 pr-2 pl-4"
>
	{@render icon()}
	<div class="min-w-0 flex-1 text-sm">
		<h2 class="font-medium">{title}</h2>
		<p class="text-muted-foreground tabular-nums">{text}</p>
	</div>
	<Button variant="ghost" size="icon" aria-label={closeLabel} title={closeLabel} onclick={onclose}>
		<XIcon />
	</Button>
</section>
