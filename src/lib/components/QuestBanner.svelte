<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import XIcon from '@lucide/svelte/icons/x';
	import { questIcons } from '#lib/components/quest-icons.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { recoveryAnswers, roundsDone, roundsForSolid, runToday } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import { questTarget, questTypes, type Quest } from '#lib/quests.js';
	import type { TopicState } from '#lib/trainer/state.svelte.js';

	interface Props {
		quest: Quest;
		/** Of the quest's topic, if it is about one. */
		state?: TopicState;
		/** Goes back to all enabled exercises. */
		onstop: () => void;
	}

	let { quest, state, onstop }: Props = $props();

	let { title } = $derived(questTypes[quest.type]);
	let Icon = $derived(quest.done ? CircleCheckIcon : questIcons[quest.type]);
	const answersLeft = (count: number, suffix = '') =>
		`${count} correct ${count === 1 ? 'answer' : `answers${suffix}`} left`;
	let progress = $derived.by(() => {
		if (quest.done) return state ? 'Done. Back to all enabled exercises.' : 'Done.';
		const target = questTarget(quest.type);
		if (target) return `${quest.count} of ${target.target} ${target.unit}`;
		if (!state) return '';
		const { topic, set } = state;
		switch (quest.type) {
			case 'flawless':
			case 'master':
				return `${runToday(topic, currentDay()).length} of ${set.size} without a mistake`;
			case 'fix':
				return answersLeft(Math.max(1, recoveryAnswers(topic)), ' in a row');
			case 'solidify':
				return answersLeft(
					Math.max(
						1,
						recoveryAnswers(topic),
						roundsForSolid * set.questions - roundsDone(topic, set)
					)
				);
			default:
				return answersLeft(1);
		}
	});
</script>

<section
	aria-label="Quest"
	class="flex items-center gap-3 rounded-xl border bg-card py-2 pr-2 pl-4"
>
	<Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />
	<div class="min-w-0 flex-1 text-sm">
		<h2 class="font-medium">{title}{quest.topic ? `: ${quest.topic.name}` : ''}</h2>
		<p class="text-muted-foreground tabular-nums">{progress}</p>
	</div>
	<Button
		variant="ghost"
		size="icon"
		aria-label={quest.done || !state ? 'Close' : 'Stop this quest'}
		title={quest.done || !state ? 'Close' : 'Stop, and practice all enabled exercises'}
		onclick={onstop}
	>
		<XIcon />
	</Button>
</section>
