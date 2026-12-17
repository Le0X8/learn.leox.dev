/**
 * Achievements, stars and what they unlock. Pure functions, see `achievements.svelte.ts` for the saved data.
 *
 * Every achievement has five levels, the secret ones only one. Once reached, a level stays, even if
 * topics fade. Most of them reward knowledge and regularity; only a few count plain exercises.
 */
import type { ExerciseEvent } from './quests';

export const medals = ['bronze', 'silver', 'gold', 'platinum', 'diamond'] as const;
export type Medal = (typeof medals)[number];

/** Stars per level. */
export const medalStars = [5, 10, 20, 40, 80] as const;
export const secretStars = 25;
export const questStars = 1;
/** On top if all quests of a day are done. */
export const allQuestsStars = 2;

type Levels = readonly [number, number, number, number, number];

interface Definition {
	title: string;
	/** What the number is, such as: 10 topics mastered. */
	goal: string;
	/** Singular, if there is a level for a single one. */
	one?: string;
	levels: Levels;
}

export const achievementGroups = {
	Knowledge: {
		mastered: {
			title: 'Gem collector',
			goal: 'topics mastered',
			one: 'topic mastered',
			levels: [1, 10, 40, 100, 200]
		},
		solid: { title: 'Solid ground', goal: 'topics solid or better', levels: [5, 25, 60, 120, 200] },
		hard: {
			title: 'Summit',
			goal: 'hard topics mastered',
			one: 'hard topic mastered',
			levels: [1, 5, 15, 40, 70]
		},
		explored: { title: 'Explorer', goal: 'topics tried', levels: [10, 50, 100, 150, 200] },
		tools: {
			title: 'Toolbox',
			goal: 'tools completely mastered',
			one: 'tool completely mastered',
			levels: [1, 3, 6, 12, 18]
		},
		layers: {
			title: 'Full stack',
			goal: 'course sections completely mastered',
			one: 'course section completely mastered',
			levels: [1, 2, 3, 5, 7]
		}
	},
	Precision: {
		row: {
			title: 'Sharpshooter',
			goal: 'correct answers in a row',
			levels: [10, 25, 50, 100, 200]
		},
		flawless: { title: 'Clean sheet', goal: 'flawless sets', levels: [5, 25, 100, 250, 500] },
		quick: {
			title: 'Speedrunner',
			goal: 'answers within the target time, with “Track time” on',
			levels: [10, 100, 300, 750, 1500]
		},
		fixed: {
			title: 'Comeback',
			goal: 'failing topics back on track',
			one: 'failing topic back on track',
			levels: [1, 10, 25, 50, 100]
		},
		rescued: {
			title: 'Life saver',
			goal: 'topics refreshed right before they fade',
			levels: [3, 20, 50, 100, 200]
		}
	},
	Dedication: {
		streak: { title: 'On fire', goal: 'learning days in a row', levels: [3, 7, 14, 30, 60] },
		goals: {
			title: 'Goal getter',
			goal: 'full daily goals',
			one: 'full daily goal',
			levels: [1, 7, 20, 50, 100]
		},
		quests: { title: 'Adventurer', goal: 'quests done', levels: [3, 25, 75, 150, 300] },
		boards: {
			title: 'Completionist',
			goal: 'days with all quests done',
			one: 'day with all quests done',
			levels: [1, 7, 20, 50, 100]
		},
		exercises: {
			title: 'Workhorse',
			goal: 'exercises finished',
			levels: [100, 500, 1500, 4000, 10000]
		},
		bestDay: { title: 'Marathon', goal: 'exercises on one day', levels: [30, 50, 80, 120, 160] }
	}
} as const satisfies Record<string, Record<string, Definition>>;

/** Their goal is only shown once they are reached. */
export const secrets = {
	earlyBird: { title: 'Early bird', goal: 'An exercise between 5 and 7 in the morning' },
	nightOwl: { title: 'Night owl', goal: 'An exercise between midnight and 4 in the morning' },
	perfectDay: { title: 'Perfect day', goal: '25 exercises on one day without a single mistake' },
	allRounder: { title: 'All-rounder', goal: 'Six different tools on one day' },
	welcomeBack: { title: 'Welcome back', goal: 'Practicing again after two weeks off' }
} as const;

type Groups = typeof achievementGroups;
export type LeveledId = { [Group in keyof Groups]: keyof Groups[Group] }[keyof Groups];
export type SecretId = keyof typeof secrets;
export type AchievementId = LeveledId | SecretId;

export const leveled = Object.assign({}, ...Object.values(achievementGroups)) as Record<
	LeveledId,
	Definition
>;

/** Such as: 1,500 exercises finished */
export function goalText(id: LeveledId, count: number): string {
	const { goal, one } = leveled[id];
	return `${count.toLocaleString('en')} ${count === 1 && one ? one : goal}`;
}

export const leveledIds = Object.keys(leveled) as LeveledId[];
export const secretIds = Object.keys(secrets) as SecretId[];
export const isSecret = (id: AchievementId): id is SecretId => Object.hasOwn(secrets, id);

export const totalLevels = leveledIds.length * medals.length + secretIds.length;

/** Current numbers; the secret ones are 0 or 1. */
export type Values = Record<AchievementId, number>;

/** Reached levels, 0 to 5. Missing means 0. */
export type Earned = Readonly<Partial<Record<AchievementId, number>>>;

export const levelOf = (id: AchievementId, value: number) =>
	isSecret(id) ? Math.min(1, value) : leveled[id].levels.filter((goal) => value >= goal).length;

/** Adds newly reached levels. Returns the same object if there are none. */
export function addEarned(earned: Earned, values: Values): Earned {
	const higher = [...leveledIds, ...secretIds]
		.map((id) => [id, levelOf(id, values[id])] as const)
		.filter(([id, level]) => level > (earned[id] ?? 0));
	return higher.length ? { ...earned, ...Object.fromEntries(higher) } : earned;
}

export function starsFor(id: AchievementId, level: number): number {
	if (isSecret(id)) return level * secretStars;
	return medalStars.slice(0, level).reduce((sum, stars) => sum + stars, 0);
}

/** Counted as it happens, as the progress of the tools doesn't contain it. */
export interface Stats {
	/** Correct answers in a row, across all tools. */
	row: number;
	bestRow: number;
	flawless: number;
	quick: number;
	fixed: number;
	rescued: number;
	goals: number;
	quests: number;
	boards: number;
	/** Reached secrets. */
	secrets: readonly SecretId[];
	/** What the secrets need to know about the current day. */
	today: { day: number; count: number; mistakes: number; tools: readonly string[] };
}

export const noStats: Stats = {
	row: 0,
	bestRow: 0,
	flawless: 0,
	quick: 0,
	fixed: 0,
	rescued: 0,
	goals: 0,
	quests: 0,
	boards: 0,
	secrets: [],
	today: { day: 0, count: 0, mistakes: 0, tools: [] }
};

export interface StatsEvent extends Pick<ExerciseEvent, 'tool' | 'correct' | 'quick'> {
	day: number;
	/** 0 to 23 */
	hour: number;
	/** Last day with an exercise before this one, if there was any. */
	lastDay?: number;
	/** Completed a flawless set. */
	flawless: boolean;
	/** The topic isn't failing anymore. */
	fixed: boolean;
	/** The topic was about to fade. */
	rescued: boolean;
	/** Reached the full daily goal. */
	goal: boolean;
	/** Finished quests. */
	quests: number;
	/** Finished the last quest of the day. */
	board: boolean;
}

export function addToStats(stats: Stats, event: StatsEvent): Stats {
	const { day, hour, lastDay, tool, correct } = event;
	const before = stats.today.day === day ? stats.today : { ...noStats.today, day };
	const today = {
		day,
		count: before.count + 1,
		mistakes: before.mistakes + (correct ? 0 : 1),
		tools: before.tools.includes(tool) ? before.tools : [...before.tools, tool]
	};
	const reached: Record<SecretId, boolean> = {
		earlyBird: hour >= 5 && hour < 7,
		nightOwl: hour < 4,
		perfectDay: today.count >= 25 && !today.mistakes,
		allRounder: today.tools.length >= 6,
		welcomeBack: lastDay !== undefined && day - lastDay >= 14
	};
	const row = correct ? stats.row + 1 : 0;
	const add = (count: number, matches: boolean) => count + (matches ? 1 : 0);
	return {
		row,
		bestRow: Math.max(stats.bestRow, row),
		flawless: add(stats.flawless, event.flawless),
		quick: add(stats.quick, event.quick),
		fixed: add(stats.fixed, event.fixed),
		rescued: add(stats.rescued, event.rescued),
		goals: add(stats.goals, event.goal),
		quests: stats.quests + event.quests,
		boards: add(stats.boards, event.board),
		secrets: secretIds.filter((id) => reached[id] || stats.secrets.includes(id)),
		today
	};
}

/** Stars are never spent, they only add up. */
export const totalStars = (earned: Earned, { quests, boards }: Pick<Stats, 'quests' | 'boards'>) =>
	quests * questStars +
	boards * allQuestsStars +
	[...leveledIds, ...secretIds].reduce((sum, id) => sum + starsFor(id, earned[id] ?? 0), 0);

/** Looks of the daily ring, by the stars that unlock them. */
export const ringStyles = {
	teal: { name: 'Teal', stars: 0 },
	ocean: { name: 'Ocean', stars: 50 },
	ember: { name: 'Ember', stars: 150 },
	aurora: { name: 'Aurora', stars: 400 },
	gold: { name: 'Pure gold', stars: 1000 },
	prism: { name: 'Prism', stars: 2000 }
} as const;
export type RingStyle = keyof typeof ringStyles;
export const ringStyleIds = Object.keys(ringStyles) as RingStyle[];

/** Styles that became available between two numbers of stars. */
export const unlockedBetween = (before: number, after: number) =>
	ringStyleIds.filter((id) => ringStyles[id].stars > before && ringStyles[id].stars <= after);

export interface StoredAchievements {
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

/** Turns whatever was saved into valid data. */
export function parseAchievements(value: unknown): StoredAchievements {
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
}
