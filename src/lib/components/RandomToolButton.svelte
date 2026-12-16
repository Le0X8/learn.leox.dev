<script lang="ts">
	import DicesIcon from '@lucide/svelte/icons/dices';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ToolSlug } from '#lib/catalog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';

	/** Disabled without tools to choose from. */
	let { tools }: { tools: readonly { course: string; tool: ToolSlug }[] } = $props();

	function openRandomTool() {
		const choice = tools[Math.floor(Math.random() * tools.length)];
		return goto(resolve('/[course]/[tool]', choice));
	}
</script>

<Button
	variant="outline"
	size="icon"
	aria-label="Open a random tool"
	title="Random tool that isn't mastered yet"
	disabled={!tools.length}
	onclick={openRandomTool}
>
	<DicesIcon />
</Button>
