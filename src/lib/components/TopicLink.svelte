<!--
	@component
	Name and difficulty of a topic. Opens its tool, which then only asks for this topic.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { coursesLinking, tools, type ToolSlug } from '#lib/catalog/index.js';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import type { Difficulty } from '#lib/trainer/exercise.js';

	interface Props {
		tool: ToolSlug;
		kind: string;
		/** Display name of the kind. */
		name: string;
		difficulty: Difficulty;
		/** From which the tool is opened. By default, the first one with the tool. */
		course?: string;
	}

	let { tool, kind, name, difficulty, course }: Props = $props();
</script>

<a
	href="{resolve('/[course]/[tool]', {
		course: course ?? coursesLinking(tool)[0].slug,
		tool
	})}?topic={kind}&level={difficulty}"
	title="Practice only this topic ({tools[tool].title})"
	class="truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
>
	{name}
</a>
<DifficultyBadge {difficulty} />
