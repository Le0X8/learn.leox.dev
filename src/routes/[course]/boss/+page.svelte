<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import HourglassIcon from '@lucide/svelte/icons/hourglass';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import SwordsIcon from '@lucide/svelte/icons/swords';
	import { resolve } from '$app/paths';
	import { medals } from '#lib/achievements.js';
	import { bossQuestions, bossRanks, planBoss } from '#lib/boss.js';
	import { BossSession } from '#lib/boss-session.svelte.js';
	import { tools, type ToolGroup } from '#lib/catalog/index.js';
	import { medalColors } from '#lib/components/achievement-icons.js';
	import BossResult from '#lib/components/BossResult.svelte';
	import { celebrate } from '#lib/components/celebrate.js';
	import DailyStatus from '#lib/components/DailyStatus.svelte';
	import DifficultyBadge from '#lib/components/DifficultyBadge.svelte';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import SessionGuard from '#lib/components/SessionGuard.svelte';
	import SessionQuestion from '#lib/components/SessionQuestion.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { courseBosses, finishBoss } from '#lib/daily.svelte.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { currentDay } from '#lib/planner.js';
	import { awayLimit } from '#lib/runs.js';
	import { formatDuration } from '#lib/stopwatch.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let course = $derived(data.course);

	let today = $state(currentDay());
	let bosses = $derived(courseBosses(data, today));

	let session = $state.raw<BossSession>();
	let opponent = $derived(course.groups.find(({ slug }) => slug === session?.fight.group)?.boss);
	let loading = $state<string>();
	let loadingFailed = $state(false);
	let leaving = $state(false);

	async function start(group: ToolGroup, rank: (typeof medals)[number]) {
		loading = group.slug;
		loadingFailed = false;
		const summaries = data.tools.map(({ tool, summarize }) => ({
			tool,
			topics: summarize().topics
		}));
		try {
			session = await BossSession.start(
				{ day: today, course: course.slug, group: group.slug, rank },
				planBoss(group, summaries)
			);
			scrollTo(0, 0);
		} catch {
			loadingFailed = true;
		}
		loading = undefined;
	}

	function complete() {
		if (session) celebrate(finishBoss(session.result));
	}

	$effect(() => {
		const current = session;
		if (!current) return;
		const timer = setInterval(() => {
			if (current.tick()) complete();
		}, 200);
		return () => clearInterval(timer);
	});

	const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
</script>

<svelte:head>
	<title>Boss fights · {course.short}</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (!session?.running) today = currentDay();
	}}
/>

<SessionGuard
	bind:leaving
	{session}
	title="Run away?"
	description="Your answers still count, but the boss recovers completely."
	action="Run away"
	onend={() => (session = undefined)}
/>

<!-- At least as tall as the screen, so that the footer doesn't jump between questions. -->
<div class="min-h-svh">
	{#if session?.running && opponent}
		{@const {
			question,
			index,
			questions,
			correct,
			health,
			spare,
			left,
			limit,
			complete: over
		} = session}
		{@const BossIcon = opponent.icon}
		<div class="mb-4 space-y-3">
			<div class="flex items-center gap-x-4">
				{#key correct}
					<span
						class={[
							'grid size-14 shrink-0 place-items-center rounded-full',
							medalColors[session.fight.rank],
							correct && 'hit'
						]}
					>
						<BossIcon class="size-8" aria-hidden="true" />
					</span>
				{/key}
				<div class="min-w-0 flex-1">
					<div class="flex items-center justify-between gap-x-4">
						<h1 class="truncate text-xl font-semibold tracking-tight">{opponent.name}</h1>
						<Button variant="outline" size="sm" onclick={() => (leaving = true)} disabled={over}>
							Run away
						</Button>
					</div>
					<div
						role="meter"
						aria-label="Health of the boss"
						aria-valuemin={0}
						aria-valuemax={health}
						aria-valuenow={Math.max(0, health - correct)}
						class="mt-2 flex gap-1"
					>
						{#each { length: health }, point (point)}
							<span
								class={[
									'h-2.5 flex-1 rounded-full transition-colors duration-500',
									point < health - correct ? 'bg-failed' : 'bg-border'
								]}
							></span>
						{/each}
					</div>
				</div>
			</div>
			<div class="flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm tabular-nums">
				<p>
					<span class="font-medium">Question {index + 1} of {questions.length}</span>
					<span class="text-muted-foreground">
						· {spare > 0
							? `${spare} more ${spare === 1 ? 'mistake' : 'mistakes'} allowed`
							: 'no more mistakes allowed'}
					</span>
				</p>
				<p
					role="timer"
					class={['flex items-center gap-1.5 font-medium', left < limit / 5 && 'text-destructive']}
				>
					<HourglassIcon class="size-4" aria-hidden="true" />
					{formatDuration(left)} left
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
				<span class="font-medium text-foreground">{tools[question.tool].title}</span>
				<span>{question.name}</span>
				<DifficultyBadge difficulty={question.difficulty} />
			</div>
		</div>
		{#key index}
			<SessionQuestion {session} oncomplete={complete} />
		{/key}
	{:else}
		<a
			href={resolve('/[course]', { course: course.slug })}
			aria-label="Back to {course.title}"
			class="mb-4 flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<ArrowLeftIcon class="size-4 shrink-0" aria-hidden="true" />
			<span lang="de">{course.title}</span>
		</a>
		<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<h1 class="text-2xl font-semibold tracking-tight">
				Boss fights <GermanTerm term="Endgegner" />
			</h1>
			<DailyStatus />
		</div>

		<div class="space-y-4">
			{#if session?.interrupted}
				<Card.Root role="alert">
					<Card.Content>
						<h2 class="text-lg font-medium">The fight was interrupted</h2>
						<p class="mt-1 max-w-prose font-serif text-lg">
							Your answers still count for your topics and the daily goal. The boss waits until you
							have time for a whole fight.
						</p>
					</Card.Content>
				</Card.Root>
			{:else if session && opponent}
				<BossResult {session} name={opponent.name} />
			{/if}
			{#if loadingFailed}
				<p role="alert" class="text-destructive">
					The questions could not be loaded. Check your connection and try again.
				</p>
			{/if}

			<Card.Root class="gap-0 py-0">
				<ul class="divide-y">
					{#each bosses as { group, solid, total, unlocked, beaten, rank, beatenToday, ready } (group.slug)}
						{@const BossIcon = group.boss.icon}
						{@const { health, time, stars } = bossRanks[rank]}
						<!-- On phones, the ranks are below the text. -->
						<li
							id={group.slug}
							aria-label={group.boss.name}
							class="grid scroll-mt-4 grid-cols-[auto_minmax(0,1fr)_2.25rem] items-center gap-x-4 gap-y-1.5 px-4 py-3 target:bg-muted/60 sm:grid-cols-[auto_minmax(0,1fr)_auto_5.5rem]"
						>
							<span
								class={[
									'grid size-11 place-items-center rounded-full max-sm:row-span-2',
									beaten
										? medalColors[beaten]
										: ready
											? 'bg-primary text-primary-foreground'
											: 'bg-muted text-muted-foreground'
								]}
							>
								<BossIcon class="size-6" aria-hidden="true" />
							</span>
							<div class="min-w-0">
								<h2 class="flex flex-wrap items-baseline gap-x-3 text-base font-medium">
									{group.boss.name}
									<span lang="de" class="text-sm font-normal text-muted-foreground">
										{group.title}
									</span>
								</h2>
								<!-- Room for two lines on phones, so that nothing moves when it is known. -->
								<div class="text-muted-foreground tabular-nums max-sm:min-h-10">
									{#if !saved.ready}
										<div class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></div>
									{:else if beatenToday}
										Beaten today, back tomorrow{rank === beaten ? '' : ' and stronger'}
									{:else if unlocked}
										{capitalize(rank)}: {health} of {bossQuestions} correct in {time * 100}% of the
										time
									{:else}
										{solid} of {total} topics solid
									{/if}
								</div>
							</div>
							<ol class="flex gap-1.5 max-sm:col-start-2" aria-label="Ranks">
								{#each medals as medal, index (medal)}
									{@const reached = beaten !== undefined && index <= medals.indexOf(beaten)}
									<li
										title="{capitalize(medal)}: {reached
											? 'beaten'
											: `earns ${bossRanks[medal].stars} stars`}"
										class={[
											'size-3.5 rounded-full',
											reached
												? medalColors[medal]
												: 'border border-dashed border-muted-foreground/50'
										]}
									>
										<span class="sr-only">{medal} {reached ? 'beaten' : 'not beaten yet'}</span>
									</li>
								{/each}
							</ol>
							<!-- As tall as the button, also without it. -->
							<div
								class="flex h-9 justify-end max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1"
							>
								{#if saved.ready && ready}
									<Button
										class="max-sm:size-9 max-sm:px-0"
										disabled={loading !== undefined}
										title="Earns up to {stars} stars"
										aria-label="Fight"
										onclick={() => start(group, rank)}
									>
										{#if loading === group.slug}
											<LoaderCircleIcon class="animate-spin" />
										{:else}
											<SwordsIcon />
										{/if}
										<span class="max-sm:hidden">Fight</span>
									</Button>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			</Card.Root>
		</div>

		<h2 class="mt-10 text-lg font-medium">How it works</h2>
		<ul class="mt-2 max-w-prose list-disc space-y-1 pl-5 font-serif text-lg leading-snug">
			<li>
				Every part of the course has a boss. It appears once all topics there are solid, and stays
				after the first fight.
			</li>
			<li>
				It asks {bossQuestions} hard questions, without hints. Every correct answer is a hit. The clock
				doesn’t run while you read a solution.
			</li>
			<li>
				Once you beat it, it comes back the next day, on the next rank: from bronze to diamond, with
				less time and fewer mistakes. If you lose, you can try again right away.
			</li>
			<li>
				Do it in one go: the fight ends after more than {awayLimit / 1000} seconds away from this tab,
				or a few minutes without any input.
			</li>
		</ul>
	{/if}
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.hit {
			animation: hit 500ms ease-out;
		}
	}

	@keyframes hit {
		20% {
			transform: translateX(-6px) rotate(-10deg) scale(0.9);
		}
		50% {
			transform: translateX(5px) rotate(8deg);
		}
		75% {
			transform: translateX(-3px) rotate(-4deg);
		}
	}
</style>
