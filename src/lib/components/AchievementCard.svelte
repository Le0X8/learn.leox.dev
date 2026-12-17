<!--
	@component
	One achievement with its levels. Without `value`, a skeleton of the same size.
-->
<script lang="ts">
	import CircleQuestionMarkIcon from '@lucide/svelte/icons/circle-question-mark';
	import StarIcon from '@lucide/svelte/icons/star';
	import {
		goalText,
		isSecret,
		leveled,
		medals,
		medalStars,
		secrets,
		secretStars,
		type AchievementId
	} from '#lib/achievements.js';
	import { achievementIcons, medalColors } from '#lib/components/achievement-icons.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { centerIcon } from '#lib/components/center-icon.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	interface Props {
		id: AchievementId;
		/** Reached levels. They stay, even if the value drops. */
		level: number;
		value?: number;
		/** Where it stands now, if the value is a record. Empty until it is known. */
		now?: string;
		/** Reached since the last visit. */
		isNew: boolean;
	}

	let { id, level, value, now, isNew }: Props = $props();

	let hidden = $derived(isSecret(id) && !level);
	let Icon = $derived(hidden ? CircleQuestionMarkIcon : achievementIcons[id]);
	let medal = $derived(isSecret(id) || !level ? undefined : medals[level - 1]);
	/** The next level, or the last one once everything is reached. */
	let next = $derived(isSecret(id) ? 1 : leveled[id].levels[Math.min(level, medals.length - 1)]);
	let complete = $derived(level === (isSecret(id) ? 1 : medals.length));
	let stars = $derived(isSecret(id) ? secretStars : medalStars[Math.min(level, medals.length - 1)]);
	let title = $derived(hidden ? 'Secret' : isSecret(id) ? secrets[id].title : leveled[id].title);
	let goal = $derived(
		hidden ? 'Keep practicing to find out' : isSecret(id) ? secrets[id].goal : goalText(id, next)
	);
</script>

<Card.Root role="listitem" class="py-5">
	<Card.Content class="flex h-full flex-row gap-4 px-5">
		<div class="flex shrink-0 flex-col items-center gap-2">
			<span
				class={[
					'grid size-12 place-items-center rounded-full',
					medal
						? medalColors[medal]
						: level
							? 'bg-primary text-primary-foreground'
							: 'bg-muted text-muted-foreground'
				]}
			>
				<Icon class="size-6" aria-hidden="true" {@attach centerIcon} />
			</span>
			{#if !isSecret(id)}
				<span class="flex gap-1" aria-hidden="true">
					{#each medals as name, index (name)}
						<span class={['size-1.5 rounded-full', index < level ? medalColors[name] : 'bg-border']}
						></span>
					{/each}
				</span>
			{/if}
		</div>
		<div class="flex min-w-0 flex-1 flex-col">
			<h3 class="flex items-center gap-2 text-base leading-6 font-medium">
				<span class="truncate">{title}</span>
				{#if isNew}<Badge>New</Badge>{/if}
				{#if medal}<span class="sr-only">{medal}, level {level} of {medals.length}</span>{/if}
			</h3>
			<div class="mb-3 text-muted-foreground">
				{#if value === undefined}
					<!-- The goal depends on the level. -->
					<Skeleton class="mt-0.5 h-4 w-4/5" />
					<p class="invisible -mt-4.5">{goal}</p>
				{:else}
					<p>{goal}</p>
				{/if}
				{#if now !== undefined}<p class="min-h-5 tabular-nums">{now}</p>{/if}
			</div>
			{#if !isSecret(id)}
				<div class="mt-auto h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
					<div
						class="h-full rounded-full bg-primary"
						style:width="{complete ? 100 : Math.min(1, (value ?? 0) / next) * 100}%"
					></div>
				</div>
			{/if}
			<div
				class={[
					'mt-1.5 flex h-5 items-center justify-between gap-2 text-muted-foreground tabular-nums',
					isSecret(id) && 'mt-auto'
				]}
			>
				{#if value === undefined}
					<Skeleton class="h-4 w-16" />
				{:else if complete}
					<span>{isSecret(id) ? 'Found' : 'Complete'}</span>
				{:else if hidden}
					<span>Not found yet</span>
				{:else}
					<span>{value.toLocaleString('en')} of {next.toLocaleString('en')}</span>
				{/if}
				{#if value !== undefined && !complete}
					<span class="flex items-center gap-1" title="Stars for the next level">
						+{stars}
						<StarIcon class="size-3.5 fill-gold text-gold" aria-label="stars" />
					</span>
				{/if}
			</div>
		</div>
	</Card.Content>
</Card.Root>
