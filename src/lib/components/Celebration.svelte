<script lang="ts">
	import FlameIcon from '@lucide/svelte/icons/flame';
	import TargetIcon from '@lucide/svelte/icons/target';
	import TrophyIcon from '@lucide/svelte/icons/trophy';
	import XIcon from '@lucide/svelte/icons/x';
	import { tierStyles } from '#lib/components/tiers.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Achievement } from '#lib/daily.svelte.js';

	let { achievements, closeToast }: { achievements: Achievement[]; closeToast?: () => void } =
		$props();

	const icons = {
		mastered: tierStyles.mastered.Icon,
		solid: tierStyles.solid.Icon,
		goal: TrophyIcon,
		streak: FlameIcon,
		quest: TargetIcon
	};
	const sparks = 10;
	/** Only for the big ones. */
	const hasSparks = (type: Achievement['type']) => type === 'mastered' || type === 'goal';
</script>

<div
	class="relative w-full rounded-xl border bg-popover p-4 pr-12 font-sans text-popover-foreground shadow-lg"
>
	<ul role="list" class="space-y-3">
		{#each achievements as { type, title, description }, index (index)}
			{@const Icon = icons[type]}
			<li class="flex items-center gap-3" style:--delay="{index * 250}ms">
				<span class="relative grid size-10 shrink-0 place-items-center">
					{#if hasSparks(type)}
						{#each { length: sparks }, spark (spark)}
							<span
								class="spark absolute size-1.5 rounded-full bg-primary"
								style:--angle="{(spark * 360) / sparks}deg"
								aria-hidden="true"
							></span>
						{/each}
					{/if}
					<span
						class="pop grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"
					>
						<Icon class="size-5" aria-hidden="true" />
					</span>
				</span>
				<span class="min-w-0">
					<span class="block text-sm font-semibold">{title}</span>
					{#if description}
						<span class="block text-sm text-muted-foreground tabular-nums">{description}</span>
					{/if}
				</span>
			</li>
		{/each}
	</ul>
	<Button
		variant="ghost"
		size="icon-sm"
		class="absolute top-2 right-2"
		aria-label="Close"
		onclick={closeToast}
	>
		<XIcon />
	</Button>
</div>

<style>
	.spark {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.pop {
			animation: pop 600ms var(--delay) cubic-bezier(0.34, 1.8, 0.64, 1) backwards;
		}
		.spark {
			animation: fly 900ms calc(var(--delay) + 150ms) ease-out;
		}
	}

	@keyframes pop {
		from {
			transform: scale(0) rotate(-45deg);
		}
	}

	@keyframes fly {
		from {
			opacity: 1;
			transform: rotate(var(--angle)) translateX(0.75rem);
		}
		to {
			opacity: 0;
			transform: rotate(var(--angle)) translateX(2.75rem) scale(0.3);
		}
	}
</style>
