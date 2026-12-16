import {
	addEarned,
	addToStats,
	levelOf,
	leveledIds,
	ringStyleIds,
	ringStyles,
	secretIds,
	totalStars,
	type AchievementId,
	type Earned,
	type RingStyle,
	type Stats,
	type StatsEvent,
	type Values
} from './achievements';
import type { CourseSummaries } from './course-progress';
import { habit } from './habit.svelte';
import { Persisted } from './persisted.svelte';
import { currentDay } from './planner';
import { sumCounts, totalAttempts } from './practice';

interface Stored {
	stats: Stats;
	earned: Earned;
	/** What was earned when the achievements were last looked at. */
	seen: Earned;
	ring: RingStyle;
}

const asRecord = (value: unknown) =>
	(typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
const asCount = (value: unknown) =>
	Number.isSafeInteger(value) ? Math.max(0, value as number) : 0;
const asStrings = (value: unknown) =>
	Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

const allIds: readonly AchievementId[] = [...leveledIds, ...secretIds];
const parseEarned = (value: unknown): Earned =>
	Object.fromEntries(
		allIds
			.map((id) => [id, Math.min(levelOf(id, Infinity), asCount(asRecord(value)[id]))] as const)
			.filter(([, level]) => level > 0)
	);

const stored = new Persisted<Stored>('achievements', (value) => {
	const { stats, earned, seen, ring } = asRecord(value);
	const { secrets, today, ...counts } = asRecord(stats);
	const { day, count, mistakes, tools } = asRecord(today);
	const reached = asStrings(secrets);
	return {
		stats: {
			row: asCount(counts.row),
			bestRow: asCount(counts.bestRow),
			flawless: asCount(counts.flawless),
			quick: asCount(counts.quick),
			fixed: asCount(counts.fixed),
			rescued: asCount(counts.rescued),
			goals: asCount(counts.goals),
			quests: asCount(counts.quests),
			boards: asCount(counts.boards),
			secrets: secretIds.filter((id) => reached.includes(id)),
			today: {
				day: asCount(day),
				count: asCount(count),
				mistakes: asCount(mistakes),
				tools: asStrings(tools)
			}
		},
		earned: parseEarned(earned),
		seen: parseEarned(seen),
		ring: ringStyleIds.find((id) => id === ring) ?? 'teal'
	};
});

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
	const secret = (id: (typeof secretIds)[number]) => (stats.secrets.includes(id) ? 1 : 0);
	return {
		mastered: topics.filter(({ tier }) => tier === 'mastered').length,
		solid: topics.filter(({ tier }) => tier === 'mastered' || tier === 'solid').length,
		hard: topics.filter(({ tier, difficulty }) => tier === 'mastered' && difficulty === 'hard')
			.length,
		explored: topics.filter(({ tier }) => tier !== 'new').length,
		tools: complete.length,
		layers: summaries
			.flatMap(({ course }) => course.groups)
			.filter((group) => group.tools.every((tool) => complete.includes(tool))).length,
		// Older versions only counted the rows per tool.
		row: Math.max(stats.bestRow, ...tools.map(({ streak }) => streak)),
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
		earlyBird: secret('earlyBird'),
		nightOwl: secret('nightOwl'),
		perfectDay: secret('perfectDay'),
		allRounder: secret('allRounder'),
		welcomeBack: secret('welcomeBack')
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
		if (ringStyles[ring].stars <= this.stars) stored.current = { ...stored.current, ring };
	},
	count(event: StatsEvent) {
		stored.current = { ...stored.current, stats: addToStats(stored.current.stats, event) };
	},
	/** Saves newly reached levels, and returns their achievements. */
	update(summaries: readonly CourseSummaries[]): AchievementId[] {
		const before = stored.current.earned;
		const earned = addEarned(before, achievementValues(summaries));
		if (earned === before) return [];
		stored.current = { ...stored.current, earned };
		return allIds.filter((id) => earned[id] !== before[id]);
	}
};
