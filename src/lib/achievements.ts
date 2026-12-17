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
			levels: [5, 25, 75, 150, 200]
		},
		solid: {
			title: 'Solid ground',
			goal: 'topics solid or better',
			levels: [10, 40, 90, 150, 200]
		},
		hard: {
			title: 'Summit',
			goal: 'hard topics mastered',
			levels: [3, 10, 25, 45, 70]
		},
		explored: { title: 'Explorer', goal: 'topics tried', levels: [25, 75, 125, 175, 210] },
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
			levels: [15, 30, 60, 100, 200]
		},
		flawless: { title: 'Clean sheet', goal: 'flawless sets', levels: [10, 50, 200, 500, 1000] },
		quick: {
			title: 'Speedrunner',
			goal: 'answers within the target time, with “Track time” on',
			levels: [25, 200, 750, 2000, 5000]
		},
		fixed: {
			title: 'Comeback',
			goal: 'failing topics back on track',
			levels: [5, 25, 75, 150, 300]
		},
		rescued: {
			title: 'Life saver',
			goal: 'topics refreshed right before they fade',
			levels: [5, 30, 100, 250, 500]
		}
	},
	Dedication: {
		streak: { title: 'On fire', goal: 'learning days in a row', levels: [5, 14, 30, 60, 100] },
		goals: {
			title: 'Goal getter',
			goal: 'full daily goals',
			levels: [3, 15, 40, 80, 150]
		},
		quests: { title: 'Adventurer', goal: 'quests done', levels: [10, 50, 150, 300, 600] },
		boards: {
			title: 'Completionist',
			goal: 'days with all quests done',
			levels: [3, 15, 40, 80, 150]
		},
		exercises: {
			title: 'Workhorse',
			goal: 'exercises finished',
			levels: [250, 1000, 3000, 7500, 15000]
		},
		bestDay: { title: 'Marathon', goal: 'exercises on one day', levels: [75, 100, 150, 200, 300] }
	}
} as const satisfies Record<string, Record<string, Definition>>;

/** For the secrets of one day. */
const perfectDayExercises = 40;
const allRounderTools = 8;

/** Their goal is only shown once they are reached. */
export const secrets = {
	earlyBird: { title: 'Early bird', goal: 'An exercise between 5 and 7 in the morning' },
	nightOwl: { title: 'Night owl', goal: 'An exercise between midnight and 4 in the morning' },
	perfectDay: {
		title: 'Perfect day',
		goal: `${perfectDayExercises} exercises on one day without a single mistake`
	},
	allRounder: { title: 'All-rounder', goal: `${allRounderTools} different tools on one day` },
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
	today: {
		day: number;
		count: number;
		mistakes: number;
		tools: readonly string[];
		/** Topics that had a flawless set or recovered. Each one only counts once a day. */
		flawless: readonly string[];
		fixed: readonly string[];
	};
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
	today: { day: 0, count: 0, mistakes: 0, tools: [], flawless: [], fixed: [] }
};

export interface StatsEvent extends Pick<ExerciseEvent, 'tool' | 'correct' | 'quick'> {
	/** Identifies the topic across all tools. */
	topic: string;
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

const include = (list: readonly string[], entry: string) =>
	list.includes(entry) ? list : [...list, entry];

export function addToStats(stats: Stats, event: StatsEvent): Stats {
	const { day, hour, lastDay, tool, topic, correct } = event;
	const before = stats.today.day === day ? stats.today : { ...noStats.today, day };
	const today = {
		day,
		count: before.count + 1,
		mistakes: before.mistakes + (correct ? 0 : 1),
		tools: include(before.tools, tool),
		flawless: event.flawless ? include(before.flawless, topic) : before.flawless,
		fixed: event.fixed ? include(before.fixed, topic) : before.fixed
	};
	const reached: Record<SecretId, boolean> = {
		earlyBird: hour >= 5 && hour < 7,
		nightOwl: hour < 4,
		perfectDay: today.count >= perfectDayExercises && !today.mistakes,
		allRounder: today.tools.length >= allRounderTools,
		welcomeBack: lastDay !== undefined && day - lastDay >= 14
	};
	const row = correct ? stats.row + 1 : 0;
	const add = (count: number, matches: boolean) => count + (matches ? 1 : 0);
	return {
		row,
		bestRow: Math.max(stats.bestRow, row),
		flawless: stats.flawless + today.flawless.length - before.flawless.length,
		quick: add(stats.quick, event.quick),
		fixed: stats.fixed + today.fixed.length - before.fixed.length,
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
	const { day, count, mistakes, tools, flawless, fixed } = asRecord(today);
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
				tools: asStrings(tools),
				flawless: asStrings(flawless),
				fixed: asStrings(fixed)
			}
		},
		earned: parseEarned(earned),
		seen: parseEarned(seen),
		ring: ringStyleIds.find((id) => id === ring) ?? 'teal'
	};
}
