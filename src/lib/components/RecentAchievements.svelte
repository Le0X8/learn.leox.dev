<!--
	@component
	The achievements that were reached last, as a slider.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { goalText, isSecret, leveled, medals, secrets, type Reached } from '#lib/achievements.js';
	import { achievementIcons, medalColors } from '#lib/components/achievement-icons.js';
	import CardSlider from '#lib/components/CardSlider.svelte';
	import { centerIcon } from '#lib/components/center-icon.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { currentDay, formatDay } from '#lib/planner.js';

	let { reached }: { reached: readonly Reached[] } = $props();

	const today = currentDay();
	function when(day: number | undefined) {
		if (day === undefined) return 'Earlier';
		const days = today - day;
		if (days <= 0) return 'Today';
		if (days === 1) return 'Yesterday';
		return days < 14
			? `${days} days ago`
			: `${formatDay(day, { day: '2-digit' })}. ${formatDay(day, { month: 'long' })}`;
	}
</script>

<CardSlider id="achieved" title="Recent achievements" items={reached} key={({ id }: Reached) => id}>
	{#snippet card({ id, level, day }: Reached)}
		{@const Icon = achievementIcons[id]}
		{@const medal = isSecret(id) ? undefined : medals[level - 1]}
		<a
			href={resolve('/achievements')}
			aria-labelledby="achieved-{id}"
			class="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<Card.Root class="h-full justify-center py-5 transition-colors group-hover:bg-muted/50">
				<Card.Content class="flex flex-row items-center gap-4 px-5">
					<span
						class={[
							'grid size-12 shrink-0 place-items-center rounded-full',
							medal ? medalColors[medal] : 'bg-primary text-primary-foreground'
						]}
					>
						<Icon class="size-6" aria-hidden="true" {@attach centerIcon} />
					</span>
					<div class="min-w-0">
						<h3 id="achieved-{id}" class="truncate text-base font-medium">
							{isSecret(id) ? secrets[id].title : leveled[id].title}
						</h3>
						<p class="text-muted-foreground">
							{isSecret(id) ? secrets[id].goal : goalText(id, leveled[id].levels[level - 1])}
						</p>
						<p class="text-muted-foreground">
							{#if medal}<span class="capitalize">{medal}</span> ·{/if}
							{when(day)}
						</p>
					</div>
				</Card.Content>
			</Card.Root>
		</a>
	{/snippet}
</CardSlider>
