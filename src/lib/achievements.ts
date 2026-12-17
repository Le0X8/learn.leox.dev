/**
 * Achievements, stars and what they unlock. Pure functions, see `achievements.svelte.ts` for the saved data.
 *
 * Every achievement has five levels, the secret ones only one. Once reached, a level stays, even if
 * topics fade. Most of them reward knowledge and regularity; only a few count plain exercises.
 */
import { formatDay, weekday } from './planner';
import type { ExerciseEvent } from './quests';
import { isFlawless, runLength, sharpAnswers, type RunResult } from './runs';

export const medals = ['bronze', 'silver', 'gold', 'platinum', 'diamond'] as const;
export type Medal = (typeof medals)[number];

/** Stars per level. */
export const medalStars = [10, 25, 50, 100, 200] as const;
export const secretStars = 50;
export const questStars = 1;
/** On top if all quests of a day are done. */
export const allQuestsStars = 3;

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
			goal: 'answers within the target time, whenever there is a timer',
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
	Challenges: {
		runs: { title: 'Daily driver', goal: 'runs finished', levels: [3, 15, 40, 90, 180] },
		sharpRuns: {
			title: 'Razor sharp',
			goal: `runs with at least ${sharpAnswers} of ${runLength} correct`,
			one: `run with at least ${sharpAnswers} of ${runLength} correct`,
			levels: [1, 10, 25, 60, 120]
		},
		fullDays: {
			title: 'Uptime',
			goal: 'exam training days with all three runs',
			one: 'exam training day with all three runs',
			levels: [1, 3, 7, 14, 28]
		},
		overclocked: {
			title: 'Overclocked',
			goal: 'runs without a mistake, within the target time',
			one: 'run without a mistake, within the target time',
			levels: [1, 3, 7, 15, 30]
		},
		bosses: {
			title: 'Boss slayer',
			goal: 'boss fights won',
			one: 'boss fight won',
			levels: [1, 5, 12, 22, 35]
		}
	},
	Dedication: {
		streak: { title: 'On fire', goal: 'learning days in a row', levels: [5, 14, 30, 60, 100] },
		goals: {
			title: 'Goal getter',
			goal: 'full daily goals',
			levels: [3, 15, 40, 80, 150]
		},
		quests: { title: 'Adventurer', goal: 'quests done', levels: [20, 100, 300, 600, 1200] },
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
	welcomeBack: { title: 'Welcome back', goal: 'Practicing again after two weeks off' },
	phoenix: {
		title: 'Phoenix',
		goal: '10 correct answers in a row, right after 3 mistakes in a row'
	},
	sundayShift: { title: 'Sunday shift', goal: '60 exercises on a Sunday' },
	brokenRecord: { title: 'Broken record', goal: 'The same topic 20 times in a row' },
	ironNerves: { title: 'Iron nerves', goal: '15 hard exercises correct in a row' },
	reflex: { title: 'Reflex', goal: 'A correct answer in a tenth of the target time' },
	newYear: { title: 'Good resolutions', goal: 'An exercise on New Year’s Day' },
	roundTheClock: {
		title: 'Round the clock',
		goal: 'Exercises before 8 in the morning and after 10 in the evening of the same day'
	},
	buzzerBeater: { title: 'Buzzer beater', goal: 'The daily goal in the last hour of the day' },
	photoFinish: { title: 'Photo finish', goal: 'A run within 10 seconds of its target time' },
	unbreakable: { title: 'Unbreakable', goal: 'A stress test without a single mistake' }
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
	/** Stars of runs, exams and bosses, and the second ones of quests on days with an overclocked run. */
	extraStars: number;
	/** Mistakes in a row: at the moment, and right before the current run of correct answers. */
	misses: number;
	missesBefore: number;
	/** Hard exercises correct in a row. */
	hardRow: number;
	/** How often the last topic came up in a row. */
	same: { topic: string; count: number };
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
		/** Practiced before 8. */
		early: boolean;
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
	extraStars: 0,
	misses: 0,
	missesBefore: 0,
	hardRow: 0,
	same: { topic: '', count: 0 },
	secrets: [],
	today: { day: 0, count: 0, mistakes: 0, tools: [], flawless: [], fixed: [], early: false }
};

export interface StatsEvent extends Pick<
	ExerciseEvent,
	'tool' | 'difficulty' | 'correct' | 'quick' | 'flawless' | 'fixed'
> {
	/** Share of the target time it took. */
	speed: number;
	/** Identifies the topic across all tools. */
	topic: string;
	day: number;
	/** 0 to 23 */
	hour: number;
	/** Last day with an exercise before this one, if there was any. */
	lastDay?: number;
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
	const { day, hour, lastDay, tool, topic, difficulty, correct } = event;
	const before = stats.today.day === day ? stats.today : { ...noStats.today, day };
	const today = {
		day,
		count: before.count + 1,
		mistakes: before.mistakes + (correct ? 0 : 1),
		tools: include(before.tools, tool),
		flawless: event.flawless ? include(before.flawless, topic) : before.flawless,
		fixed: event.fixed ? include(before.fixed, topic) : before.fixed,
		early: before.early || (hour >= 4 && hour < 8)
	};
	const row = correct ? stats.row + 1 : 0;
	const missesBefore = !correct ? 0 : stats.row ? stats.missesBefore : stats.misses;
	const hardRow = difficulty !== 'hard' ? stats.hardRow : correct ? stats.hardRow + 1 : 0;
	const same = { topic, count: stats.same.topic === topic ? stats.same.count + 1 : 1 };
	const reached: Record<SecretId, boolean> = {
		earlyBird: hour >= 5 && hour < 7,
		nightOwl: hour < 4,
		perfectDay: today.count >= perfectDayExercises && !today.mistakes,
		allRounder: today.tools.length >= allRounderTools,
		welcomeBack: lastDay !== undefined && day - lastDay >= 14,
		phoenix: row >= 10 && missesBefore >= 3,
		sundayShift: weekday(day) === 6 && today.count >= 60,
		brokenRecord: same.count >= 20,
		ironNerves: hardRow >= 15,
		reflex: correct && event.speed <= 0.1,
		newYear: formatDay(day, { day: 'numeric', month: 'long' }) === '1 January',
		roundTheClock: today.early && hour >= 22,
		buzzerBeater: event.goal && hour === 23,
		// Decided at the end of a run.
		photoFinish: false,
		unbreakable: false
	};
	const add = (count: number, matches: boolean) => count + (matches ? 1 : 0);
	return {
		...stats,
		row,
		misses: correct ? 0 : stats.misses + 1,
		missesBefore,
		hardRow,
		same,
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

/** The secrets that are about runs. */
export function addRunToStats(stats: Stats, run: RunResult): Stats {
	const reached: Partial<Record<SecretId, boolean>> = {
		photoFinish: Math.abs(run.time - run.target) <= 10_000,
		unbreakable: run.type === 'stress' && isFlawless(run)
	};
	return {
		...stats,
		secrets: secretIds.filter((id) => reached[id] || stats.secrets.includes(id))
	};
}

/** Stars are never spent, they only add up. */
export const totalStars = (
	earned: Earned,
	{ quests, boards, extraStars }: Pick<Stats, 'quests' | 'boards' | 'extraStars'>
) =>
	quests * questStars +
	boards * allQuestsStars +
	extraStars +
	[...leveledIds, ...secretIds].reduce((sum, id) => sum + starsFor(id, earned[id] ?? 0), 0);

/** What unlocks ring styles. */
export interface RingProgress {
	stars: number;
	runs: number;
	overclocked: number;
}

/** Looks of the daily ring. Those for stars fill the first row, the cheapest first, and the others the second one. */
export const ringStyles = {
	teal: { name: 'Teal', needs: 'stars', count: 0 },
	ocean: { name: 'Ocean', needs: 'stars', count: 100 },
	ember: { name: 'Ember', needs: 'stars', count: 400 },
	forest: { name: 'Forest', needs: 'stars', count: 750 },
	aurora: { name: 'Aurora', needs: 'stars', count: 1200 },
	blossom: { name: 'Blossom', needs: 'stars', count: 2000 },
	gold: { name: 'Pure gold', needs: 'stars', count: 3000 },
	prism: { name: 'Prism', needs: 'stars', count: 6000 },
	copper: { name: 'Copper', needs: 'runs', count: 10 },
	circuit: { name: 'Circuit', needs: 'runs', count: 25 },
	chrome: { name: 'Chrome', needs: 'runs', count: 75 },
	fiber: { name: 'Fiber', needs: 'runs', count: 150 },
	plasma: { name: 'Plasma', needs: 'overclocked', count: 1 },
	neon: { name: 'Neon', needs: 'overclocked', count: 5 },
	lightning: { name: 'Lightning', needs: 'overclocked', count: 15 },
	supernova: { name: 'Supernova', needs: 'overclocked', count: 40 }
} as const satisfies Record<string, { name: string; needs: keyof RingProgress; count: number }>;
export type RingStyle = keyof typeof ringStyles;
export const ringStyleIds = Object.keys(ringStyles) as RingStyle[];

export const unlockedRings = (
	progress: RingProgress,
	/** Unlocked when they were cheaper. */
	kept: readonly RingStyle[] = []
) =>
	ringStyleIds.filter(
		(id) => kept.includes(id) || progress[ringStyles[id].needs] >= ringStyles[id].count
	);

/** Until there were runs, everything earned fewer stars, and the styles were cheaper. */
function earlierRings(earned: Earned, { quests, boards }: Stats): RingStyle[] {
	const medals = [5, 10, 20, 40, 80];
	const stars = Object.entries(earned).reduce(
		(sum, [id, level]) =>
			sum +
			(isSecret(id as AchievementId)
				? 25
				: medals.slice(0, level).reduce((sum, stars) => sum + stars, 0)),
		quests + 2 * boards
	);
	const prices = { ocean: 50, ember: 150, aurora: 400, gold: 1000, prism: 2000 };
	return ringStyleIds.filter((id) => id in prices && stars >= prices[id as keyof typeof prices]);
}

/** A level that was reached. */
export interface Reached {
	id: AchievementId;
	level: number;
	/** Missing for those from before the days were logged. */
	day?: number;
}

/** The highest level of each achievement, the newest first. */
export function recentlyReached(earned: Earned, log: readonly Reached[]): Reached[] {
	return [...leveledIds, ...secretIds]
		.filter((id) => earned[id])
		.map((id) => {
			const level = earned[id]!;
			return { id, level, day: log.find((entry) => entry.id === id && entry.level === level)?.day };
		})
		.toSorted((a, b) => (b.day ?? 0) - (a.day ?? 0) || b.level - a.level);
}

export interface StoredAchievements {
	stats: Stats;
	earned: Earned;
	/** What was earned when the achievements were last looked at. */
	seen: Earned;
	ring: RingStyle;
	/** Styles that stay unlocked, although they need more stars now. */
	keptRings: readonly RingStyle[];
	/** When the levels were reached. */
	log: readonly Reached[];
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
	const { stats, earned, seen, ring, keptRings, log } = asRecord(value);
	const { secrets, today, same, ...counts } = asRecord(stats);
	const { day, count, mistakes, tools, flawless, fixed, early } = asRecord(today);
	const last = asRecord(same);
	const reached = asStrings(secrets);
	const parsedStats: Stats = {
		row: asCount(counts.row),
		bestRow: asCount(counts.bestRow),
		flawless: asCount(counts.flawless),
		quick: asCount(counts.quick),
		fixed: asCount(counts.fixed),
		rescued: asCount(counts.rescued),
		goals: asCount(counts.goals),
		quests: asCount(counts.quests),
		boards: asCount(counts.boards),
		extraStars: asCount(counts.extraStars),
		misses: asCount(counts.misses),
		missesBefore: asCount(counts.missesBefore),
		hardRow: asCount(counts.hardRow),
		same: { topic: asStrings([last.topic])[0] ?? '', count: asCount(last.count) },
		secrets: secretIds.filter((id) => reached.includes(id)),
		today: {
			day: asCount(day),
			count: asCount(count),
			mistakes: asCount(mistakes),
			tools: asStrings(tools),
			flawless: asStrings(flawless),
			fixed: asStrings(fixed),
			early: early === true
		}
	};
	const parsedEarned = parseEarned(earned);
	return {
		stats: parsedStats,
		earned: parsedEarned,
		seen: parseEarned(seen),
		ring: ringStyleIds.find((id) => id === ring) ?? 'teal',
		keptRings: Array.isArray(keptRings)
			? ringStyleIds.filter((id) => keptRings.includes(id))
			: earlierRings(parsedEarned, parsedStats),
		log: Array.isArray(log)
			? log.filter((entry): entry is Reached => {
					const { id, level, day } = asRecord(entry);
					return allIds.some((known) => known === id) && asCount(level) > 0 && asCount(day) > 0;
				})
			: []
	};
}
