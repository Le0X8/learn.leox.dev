<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import XIcon from '@lucide/svelte/icons/x';
	import { questIcons } from '#lib/components/quest-icons.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { recoveryAnswers, runToday, type QuestionSet, type Topic } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import { questTitles, type Quest } from '#lib/quests.js';

	interface Props {
		quest: Quest;
		state: { topic: Topic; set: QuestionSet };
		/** Goes back to all enabled exercises. */
		onstop: () => void;
	}

	let { quest, state, onstop }: Props = $props();

	let Icon = $derived(quest.done ? CircleCheckIcon : questIcons[quest.type]);
	let progress = $derived.by(() => {
		if (quest.done) return 'Done. Back to all enabled exercises.';
		const { topic, set } = state;
		if (quest.type === 'flawless')
			return `${runToday(topic, currentDay()).length} of ${set.size} without a mistake`;
		const left = Math.max(1, quest.type === 'fix' ? recoveryAnswers(topic) : 1);
		return left === 1 ? '1 correct answer left' : `${left} correct answers in a row left`;
	});
</script>

<section
	aria-label="Quest"
	class="flex items-center gap-3 rounded-xl border bg-card py-2 pr-2 pl-4"
>
	<Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />
	<div class="min-w-0 flex-1 text-sm">
		<h2 class="font-medium">{questTitles[quest.type]}: {quest.name}</h2>
		<p class="text-muted-foreground tabular-nums">{progress}</p>
	</div>
	<Button
		variant="ghost"
		size="icon"
		aria-label={quest.done ? 'Close' : 'Stop this quest'}
		title={quest.done ? 'Close' : 'Stop, and practice all enabled exercises'}
		onclick={onstop}
	>
		<XIcon />
	</Button>
</section>
