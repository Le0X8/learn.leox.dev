<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import PracticeBanner from '#lib/components/PracticeBanner.svelte';
	import { questIcons } from '#lib/components/quest-icons.js';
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

<PracticeBanner
	label="Quest"
	title="{title}{quest.topic ? `: ${quest.topic.name}` : ''}"
	text={progress}
	closeLabel={quest.done || !state ? 'Close' : 'Stop this quest'}
	onclose={onstop}
>
	{#snippet icon()}<Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />{/snippet}
</PracticeBanner>
