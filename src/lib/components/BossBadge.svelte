<!--
	@component
	A boss with its state, as a link to the fights. The ring shows how much of its group is solid.
-->
<script lang="ts">
	import SwordsIcon from '@lucide/svelte/icons/swords';
	import { resolve } from '$app/paths';
	import { medalColors } from '#lib/components/achievement-icons.js';
	import type { courseBosses } from '#lib/daily.svelte.js';

	let { course, boss }: { course: string; boss: ReturnType<typeof courseBosses>[number] } =
		$props();

	let { group, solid, total, unlocked, beaten, ready } = $derived(boss);
	let BossIcon = $derived(group.boss.icon);
	let status = $derived(
		ready ? 'ready to fight' : unlocked ? 'back tomorrow' : `${solid} of ${total} topics solid`
	);
	let share = $derived(unlocked ? 100 : (solid / total) * 100);
</script>

<a
	href="{resolve('/[course]/boss', { course })}#{group.slug}"
	title="{group.boss.name} ({group.title}): {status}"
	aria-label="{group.boss.name}, {status}"
	style:background="conic-gradient(var(--primary) {share}%, var(--border) 0)"
	class="relative block w-fit rounded-full p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
>
	<span
		class={[
			'grid size-9 place-items-center rounded-full border-2 border-card',
			beaten
				? medalColors[beaten]
				: ready
					? 'bg-primary text-primary-foreground'
					: 'bg-muted text-muted-foreground'
		]}
	>
		<BossIcon class="size-5" />
	</span>
	{#if ready}
		<span
			class="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full border bg-card"
		>
			<SwordsIcon class="size-3 text-primary" />
		</span>
	{/if}
</a>
