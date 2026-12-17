import {
	addEarned,
	addRunToStats,
	addToStats,
	leveledIds,
	secretIds,
	parseAchievements,
	recentlyReached,
	totalStars,
	unlockedRings,
	type AchievementId,
	type Earned,
	type Reached,
	type RingStyle,
	type SecretId,
	type StatsEvent,
	type Values
} from './achievements';
import { bosses } from './bosses.svelte';
import type { CourseSummaries } from './course-progress';
import { habit } from './habit.svelte';
import { Persisted } from './persisted.svelte';
import { currentDay } from './planner';
import { sumCounts, totalAttempts } from './practice';
import { fullDays, isOverclocked, isSharp, type RunResult } from './runs';
import { runs } from './runs.svelte';

const allIds: readonly AchievementId[] = [...leveledIds, ...secretIds];

const stored = new Persisted('achievements', parseAchievements);

/** Numbers behind all achievements, from the progress of all tools and what was counted on the way. */
export function achievementValues(summaries: readonly CourseSummaries[]): Values {
	const { stats } = stored.current;
	const tools = summaries
		.flatMap(({ tools }) => tools)
		.filter(({ tool }, index, all) => all.findIndex((other) => other.tool === tool) === index)
		.map(({ tool, summarize }) => ({ tool, ...summarize() }));
	const topics = tools.flatMap(({ topics }) => topics);
	const complete = tools
		.filter(({ topics }) => topics.every(({ tier }) => tier === 'mastered'))
		.map(({ tool }) => tool);
	const { streak, bestDay } = habit.on(currentDay());
	const reached = Object.fromEntries(
		secretIds.map((id) => [id, stats.secrets.includes(id) ? 1 : 0])
	) as Record<SecretId, number>;
	return {
		mastered: topics.filter(({ tier }) => tier === 'mastered').length,
		solid: topics.filter(({ tier }) => tier === 'mastered' || tier === 'solid').length,
		hard: topics.filter(({ tier, difficulty }) => tier === 'mastered' && difficulty === 'hard')
			.length,
		explored: topics.filter(({ tried }) => tried).length,
		tools: complete.length,
		layers: summaries
			.flatMap(({ course }) => course.groups)
			.filter((group) => group.tools.every((tool) => complete.includes(tool))).length,
		// Not the rows of the tools: a mistake in one of them doesn't end those of the others.
		row: stats.bestRow,
		flawless: stats.flawless,
		quick: stats.quick,
		fixed: stats.fixed,
		rescued: stats.rescued,
		streak: streak.longest,
		goals: stats.goals,
		quests: stats.quests,
		boards: stats.boards,
		exercises: totalAttempts(sumCounts(tools.map(({ counts }) => counts))),
		bestDay,
		runs: runs.all.length,
		sharpRuns: runs.all.filter(isSharp).length,
		fullDays: fullDays(runs.all),
		overclocked: runs.all.filter(isOverclocked).length,
		bosses: bosses.fights.filter(({ won }) => won).length,
		...reached
	};
}

export const achievements = {
	get earned(): Earned {
		return stored.current.earned;
	},
	get stars(): number {
		const { earned, stats } = stored.current;
		return totalStars(earned, stats);
	},
	get recent(): Reached[] {
		return recentlyReached(stored.current.earned, stored.current.log);
	},
	/** Correct answers in a row until now, across all tools. */
	get row(): number {
		return stored.current.stats.row;
	},
	/** Levels that were reached since the achievements were last looked at. */
	get unseen(): readonly AchievementId[] {
		const { earned, seen } = stored.current;
		return allIds.filter((id) => (earned[id] ?? 0) > (seen[id] ?? 0));
	},
	markSeen() {
		if (this.unseen.length) stored.current = { ...stored.current, seen: stored.current.earned };
	},
	get ring(): RingStyle {
		return stored.current.ring;
	},
	set ring(ring: RingStyle) {
		if (this.rings.includes(ring)) stored.current = { ...stored.current, ring };
	},
	/** Unlocked ring styles. */
	get rings(): RingStyle[] {
		return unlockedRings(
			{
				stars: this.stars,
				runs: runs.all.length,
				overclocked: runs.all.filter(isOverclocked).length
			},
			stored.current.keptRings
		);
	},
	addStars(extra: number) {
		const { stats } = stored.current;
		if (extra)
			stored.current = {
				...stored.current,
				stats: { ...stats, extraStars: stats.extraStars + extra }
			};
	},
	/** Quests that were finished by a run or a boss fight instead of an exercise. */
	countQuests(quests: number, board: boolean) {
		const { stats } = stored.current;
		if (quests)
			stored.current = {
				...stored.current,
				stats: {
					...stats,
					quests: stats.quests + quests,
					boards: stats.boards + (board ? 1 : 0)
				}
			};
	},
	countRun(run: RunResult) {
		stored.current = { ...stored.current, stats: addRunToStats(stored.current.stats, run) };
	},
	count(event: StatsEvent) {
		stored.current = { ...stored.current, stats: addToStats(stored.current.stats, event) };
	},
	/** Saves newly reached levels, and returns their achievements. */
	update(summaries: readonly CourseSummaries[]): AchievementId[] {
		const before = stored.current.earned;
		const earned = addEarned(before, achievementValues(summaries));
		if (earned === before) return [];
		const reached = allIds.filter((id) => earned[id] !== before[id]);
		const log = reached.map((id) => ({ id, level: earned[id]!, day: currentDay() }));
		stored.current = { ...stored.current, earned, log: [...stored.current.log, ...log] };
		return reached;
	}
};
