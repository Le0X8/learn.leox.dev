<!--
	@component
	The complete page of an exercise tool: current exercise, reference, settings and statistics.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import HourglassIcon from '@lucide/svelte/icons/hourglass';
	import TimerIcon from '@lucide/svelte/icons/timer';
	import XIcon from '@lucide/svelte/icons/x';
	import PracticeMetrics from '#lib/components/PracticeMetrics.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { tierStyles } from '#lib/components/tiers.js';
	import { daysForMastery, isWeak, roundsDone, roundsForSolid, runToday } from '#lib/mastery.js';
	import { currentDay } from '#lib/planner.js';
	import { questTool } from '#lib/quests.js';
	import { median, totalAttempts } from '#lib/practice.js';
	import { recordVisit } from '#lib/recents.svelte.js';
	import { forgetHeight, rememberHeight } from '#lib/reserved-height.js';
	import { formatDuration } from '#lib/stopwatch.js';
	import { celebrate } from '#lib/components/celebrate.js';
	import Gem from '#lib/components/Gem.svelte';
	import PracticeBanner from '#lib/components/PracticeBanner.svelte';
	import QuestBanner from '#lib/components/QuestBanner.svelte';
	import { quests } from '#lib/daily.svelte.js';
	import ExerciseCard from './ExerciseCard.svelte';
	import { levels, targetTime, type Difficulty } from './exercise';
	import type { TrainerProps } from './props';
	import { recordAnswer } from './record-answer';

	let {
		trainer,
		trackTime,
		reference,
		hintLabel,
		visual,
		customField
	}: TrainerProps<Kind, Visual> = $props();

	let { definition, allKinds } = $derived(trainer);
	let settings = $derived(trainer.settings);
	let progress = $derived(trainer.progress);

	const tierVariants = {
		mastered: 'default',
		solid: 'secondary',
		progress: 'outline',
		new: 'outline'
	} as const;

	/** What to do for the next tier. */
	function nextStep({ topic, set, tier }: ReturnType<typeof trainer.topic>) {
		if (tier === 'mastered') return 'Repeat it now and then to keep it';
		if (tier !== 'solid')
			return `${roundsDone(topic, set)} of ${roundsForSolid * set.questions} correct answers for solid`;
		const today = currentDay();
		const days = `day ${topic.flawlessDays.length} of ${daysForMastery} done`;
		return topic.flawlessDays.includes(today)
			? `Flawless set: ${days}, continue tomorrow`
			: `Flawless set: ${runToday(topic, today).length} of ${set.size} today, ${days}`;
	}

	const isKind = (kind: string): kind is Kind => allKinds.some((other) => other === kind);

	/**
	 * Opened from a quest: `?quest=1` is the first one of today. If it is about a topic, only that
	 * one comes up until it is done.
	 */
	let questNumber = $state(Number(page.url.searchParams.get('quest')));
	let quest = $derived.by(() => {
		const quest = quests.on(currentDay())[questNumber - 1];
		return quest && questTool(quest) === definition.slug ? quest : undefined;
	});
	let questTopic = $derived(
		quest?.topic && isKind(quest.topic.kind)
			? { kind: quest.topic.kind, difficulty: quest.topic.difficulty }
			: undefined
	);
	/** Opened from a link to a topic, such as a gem: `?topic=<kind>&level=<difficulty>`. */
	function linkedTopic() {
		const kind = page.url.searchParams.get('topic');
		const difficulty = levels.find((level) => level === page.url.searchParams.get('level'));
		return kind && isKind(kind) && difficulty ? { kind, difficulty } : undefined;
	}
	let focus = $state.raw(untrack(linkedTopic));
	let focusState = $derived(focus && trainer.topic(focus.kind, focus.difficulty));

	untrack(() => {
		if (focus) trainer.updateSettings({ difficulty: focus.difficulty });
		if (quest?.done) questNumber = 0;
		else if (questTopic) trainer.updateSettings({ difficulty: questTopic.difficulty });
	});

	const onlyKind = () => (quest?.done ? undefined : (questTopic?.kind ?? focus?.kind));

	function nextExercise() {
		const next = trainer.nextExercise(onlyKind());
		trainer.keepOpen(next);
		return next;
	}

	/** This quest is about time, so it needs the timer even if the switch is off. */
	const needsTimer = () => quest?.type === 'quick' && !quest.done;

	let exercise = $state.raw(untrack(() => trainer.openExercise(onlyKind()) ?? nextExercise()));
	/** Decided per exercise, so that the timer stays until the end of the last one of the quest. */
	let timedByQuest = $state(untrack(needsTimer));
	let timed = $derived(trackTime || (timedByQuest && questNumber > 0));

	function showNext() {
		exercise = nextExercise();
		timedByQuest = needsTimer();
	}
	let times = $derived(progress.times[settings.difficulty]);
	let summary = $derived(trainer.summarize());

	function recordResult(correct: boolean, time: number) {
		trainer.keepOpen();
		forgetHeight('exercise');
		celebrate(recordAnswer(trainer, exercise, correct, time, timed));
		if (page.params.course) recordVisit(definition.slug, page.params.course);
	}

	function setDifficulty(difficulty: Difficulty) {
		if (questTopic) questNumber = 0;
		focus = undefined;
		trainer.updateSettings({ difficulty });
		exercise = nextExercise();
	}

	function setKinds(enabled: Kind[]) {
		if (questTopic) questNumber = 0;
		focus = undefined;
		trainer.updateSettings({ kinds: enabled });
		if (!enabled.includes(exercise.kind)) exercise = nextExercise();
	}

	function toggleKind(kind: Kind) {
		const enabled = settings.kinds;
		setKinds(
			enabled.includes(kind) ? enabled.filter((other) => other !== kind) : [...enabled, kind]
		);
	}
</script>

<div class="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
	<div>
		<!-- Always there, to remember that there is no banner, too. -->
		<div class="not-empty:pb-6" {@attach rememberHeight('banner', { evenAfterInput: true })}>
			{#if quest}
				<QuestBanner
					{quest}
					state={questTopic && trainer.topic(questTopic.kind, questTopic.difficulty)}
					onstop={() => (questNumber = 0)}
				/>
			{:else if focus && focusState}
				<PracticeBanner
					label="Topic"
					title="Only: {definition.kinds[focus.kind]}"
					text={nextStep(focusState)}
					closeLabel="Practice all enabled exercises"
					onclose={() => (focus = undefined)}
				>
					{#snippet icon()}<Gem tier={focusState.tier} difficulty={focus?.difficulty} />{/snippet}
				</PracticeBanner>
			{/if}
		</div>
		{#key exercise}
			<div {@attach rememberHeight('exercise')}>
				<ExerciseCard
					{exercise}
					target={targetTime(definition, exercise)}
					{hintLabel}
					{visual}
					{customField}
					trackTime={timed}
					medianTime={median(progress.times[exercise.difficulty][exercise.kind])}
					onresult={recordResult}
					onnext={showNext}
				/>
			</div>
		{/key}

		{#if reference}
			<div {@attach rememberHeight('reference')}>
				<Collapsible.Root class="pt-6">
					<Collapsible.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost"><ChevronsUpDownIcon /> {reference.title}</Button>
						{/snippet}
					</Collapsible.Trigger>
					<Collapsible.Content class="max-w-xl pt-2">
						{@render reference.content()}
					</Collapsible.Content>
				</Collapsible.Root>
			</div>
		{/if}
	</div>

	<aside
		aria-label="Settings and progress"
		class="space-y-8"
		{@attach rememberHeight('sidebar', { evenAfterInput: true })}
	>
		<div {@attach rememberHeight('metrics', { evenAfterInput: true })}>
			<PracticeMetrics {summary} showTime={trackTime} />
		</div>

		<Field.Set class="gap-3">
			<Field.Legend>Difficulty</Field.Legend>
			<ToggleGroup.Root
				type="single"
				variant="outline"
				aria-label="Difficulty"
				class="w-full"
				bind:value={
					() => settings.difficulty,
					// Empty when the active level is clicked again: keep it.
					(level) => level && setDifficulty(level)
				}
			>
				{#each levels as level (level)}
					<ToggleGroup.Item
						value={level}
						class="flex-1 capitalize data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
					>
						{level}
					</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
			<Field.Description>{definition.difficulties[settings.difficulty]}</Field.Description>
		</Field.Set>

		<Field.Set class="gap-4">
			<Field.Legend>Exercises</Field.Legend>
			<Field.Description class="font-serif text-base">
				Topics you fail come up more often. Answer every question correctly {roundsForSolid} times to
				make a topic solid, and complete its set without a mistake on {daysForMastery} different days
				to master it. Without practice, topics lose their tier again. Tiers are for {settings.difficulty};
				counts include all difficulties.
				{#if trackTime}
					An answer is slow if it is correct but over the target time, which grows with the
					difficulty. Times are the median of your recent correct first attempts.
				{/if}
			</Field.Description>
			<ul class="space-y-4">
				{#each allKinds as kind (kind)}
					{@const score = progress.scores[kind]}
					{@const enabled = settings.kinds.includes(kind)}
					{@const time = median(times[kind])}
					{@const state = trainer.topic(kind, settings.difficulty)}
					{@const { label, Icon, title } = tierStyles[state.tier]}
					<li>
						<Field.Field orientation="horizontal">
							<Checkbox
								id="kind-{kind}"
								bind:checked={() => enabled, () => toggleKind(kind)}
								disabled={enabled && settings.kinds.length === 1}
							/>
							<Field.Content>
								<Field.Label for="kind-{kind}">{definition.kinds[kind]}</Field.Label>
								<div
									class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm tabular-nums"
								>
									<span class="flex flex-wrap gap-1">
										<Badge variant={tierVariants[state.tier]} {title}><Icon /> {label}</Badge>
										{#if isWeak(state.topic)}
											<Badge variant="destructive">Needs practice</Badge>
										{/if}
									</span>
									{#if totalAttempts(score)}
										<span class="flex items-center gap-1 text-muted-foreground">
											<CheckIcon class="size-3.5 text-correct" aria-hidden="true" />
											{score.correct} <span class="sr-only">correct,</span>
											{#if trackTime || score.slow}
												<HourglassIcon class="ml-1.5 size-3.5 text-slow" aria-hidden="true" />
												{score.slow} <span class="sr-only">slow,</span>
											{/if}
											<XIcon class="ml-1.5 size-3.5 text-failed" aria-hidden="true" />
											{score.failed} <span class="sr-only">failed</span>
											{#if trackTime && time !== undefined}
												<TimerIcon class="ml-1.5 size-3.5" aria-hidden="true" />
												<span class="sr-only">median time</span>
												{formatDuration(time)}
											{/if}
										</span>
									{/if}
								</div>
								<p class="text-sm text-muted-foreground tabular-nums">{nextStep(state)}</p>
							</Field.Content>
						</Field.Field>
					</li>
				{/each}
			</ul>
			{#if settings.kinds.length < allKinds.length}
				<Button variant="outline" size="sm" class="w-fit" onclick={() => setKinds(allKinds)}>
					Select all
				</Button>
			{/if}
		</Field.Set>
	</aside>
</div>
