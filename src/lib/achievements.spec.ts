import { describe, expect, it } from 'vitest';
import {
	addEarned,
	addRunToStats,
	addToStats,
	leveled,
	leveledIds,
	levelOf,
	noStats,
	parseAchievements,
	recentlyReached,
	ringStyleIds,
	secretIds,
	starsFor,
	totalStars,
	unlockedRings,
	type Earned,
	type Stats,
	type StatsEvent,
	type Values
} from './achievements';
import { courses, tools } from './catalog';
import type { RunResult } from './runs';

const values = (changes: Partial<Values> = {}) =>
	({
		...Object.fromEntries([...leveledIds, ...secretIds].map((id) => [id, 0])),
		...changes
	}) as Values;

it('has reachable levels that get harder', () => {
	for (const id of leveledIds) {
		const { levels } = leveled[id];
		expect(levels, id).toEqual([...new Set(levels)].sort((a, b) => a - b));
		expect(levels[0] === 1, id).toBe(leveled[id].one !== undefined);
	}
	expect(leveled.tools.levels[4]).toBeLessThanOrEqual(Object.keys(tools).length);
	expect(leveled.layers.levels[4]).toBeLessThanOrEqual(
		courses.flatMap(({ groups }) => groups).length
	);
});

it('keeps levels even if the numbers drop again', () => {
	const earned = addEarned({}, values({ mastered: 75, earlyBird: 1 }));
	expect(earned).toEqual({ mastered: 3, earlyBird: 1 });
	expect(addEarned(earned, values({ mastered: 2 }))).toBe(earned);
	expect(addEarned(earned, values({ mastered: 150 }))).toMatchObject({ mastered: 4 });
	expect(levelOf('mastered', 0)).toBe(0);
	expect(levelOf('mastered', 5000)).toBe(5);
});

it('adds up stars, which unlock all ring styles in the end', () => {
	expect(starsFor('mastered', 3)).toBe(85);
	const stats = { quests: 4, boards: 1, extraStars: 7 };
	expect(totalStars({ mastered: 2, nightOwl: 1 }, stats)).toBe(35 + 50 + 4 + 3 + 7);
	const everything: Earned = Object.fromEntries<number>([
		...leveledIds.map((id) => [id, 5] as const),
		...secretIds.map((id) => [id, 1] as const)
	]);
	const stars = totalStars(everything, noStats);
	expect(unlockedRings({ stars, runs: 150, overclocked: 40 })).toEqual(ringStyleIds);
	expect(unlockedRings({ stars: 750, runs: 24, overclocked: 0 })).toEqual([
		'teal',
		'ocean',
		'ember',
		'forest',
		'copper'
	]);
	expect(unlockedRings({ stars: 0, runs: 0, overclocked: 1 }, ['ember'])).toEqual([
		'teal',
		'ember',
		'plasma'
	]);
});

it('keeps ring styles that were unlocked when they were cheaper', () => {
	// 5 + 10 + 20 + 40 + 5 + 10 + 25 stars, plus 40 of quests
	const old = {
		stats: { quests: 30, boards: 5 },
		earned: { mastered: 4, row: 2, nightOwl: 1 },
		ring: 'ember'
	};
	const { keptRings, ...parsed } = parseAchievements(old);
	expect(keptRings).toEqual(['ocean', 'ember']);
	expect(parsed.ring).toBe('ember');
	expect(parseAchievements({ ...old, stats: {}, keptRings }).keptRings).toEqual(keptRings);
	expect(parseAchievements({ ...old, keptRings: [] }).keptRings).toEqual([]);
	expect(parseAchievements(null).keptRings).toEqual([]);
});

describe('stats', () => {
	const event: StatsEvent = {
		tool: 'tcp-trainer',
		topic: 'a',
		difficulty: 'easy',
		speed: 1,
		correct: true,
		quick: false,
		day: 10,
		hour: 12,
		lastDay: 9,
		flawless: false,
		fixed: false,
		rescued: false,
		goal: false,
		quests: 0,
		board: false
	};
	const run = (count: number, changes: Partial<StatsEvent> = {}, start: Stats = noStats) =>
		Array.from({ length: count }).reduce<Stats>(
			(stats) => addToStats(stats, { ...event, ...changes }),
			start
		);

	it('remembers the longest run of correct answers', () => {
		const stats = run(3, {}, run(1, { correct: false }, run(5)));
		expect(stats).toMatchObject({ row: 3, bestRow: 5 });
	});

	it('counts events', () => {
		const stats = run(2, { quick: true, flawless: true, quests: 2, board: true });
		expect(stats).toMatchObject({ quick: 2, flawless: 1, quests: 4, boards: 2, fixed: 0 });
	});

	it('ends the run with a mistake in any tool', () => {
		const stats = run(4, {}, run(1, { tool: 'http-quiz', correct: false }, run(6)));
		expect(stats).toMatchObject({ row: 4, bestRow: 6 });
	});

	it('counts a topic once a day', () => {
		const both = { flawless: true, fixed: true };
		const first = run(3, both);
		expect(first).toMatchObject({ flawless: 1, fixed: 1 });
		expect(run(2, { ...both, topic: 'b' }, first)).toMatchObject({ flawless: 2, fixed: 2 });
		expect(run(2, { ...both, day: 11 }, first)).toMatchObject({ flawless: 2, fixed: 2 });
		expect(parseAchievements(JSON.parse(JSON.stringify({ stats: first }))).stats).toEqual(first);
	});

	/** Different topics, so that only the tested secret comes up. */
	const vary = (count: number, changes: Partial<StatsEvent> = {}, start: Stats = noStats) =>
		Array.from({ length: count }).reduce<Stats>(
			(stats, _, index) => run(1, { topic: String(index), ...changes }, stats),
			start
		);

	it('finds the secrets', () => {
		expect(run(1).secrets).toEqual([]);
		expect(run(1, { hour: 6 }).secrets).toEqual(['earlyBird']);
		expect(run(1, { hour: 0 }).secrets).toEqual(['nightOwl']);
		expect(run(1, { lastDay: -4 }).secrets).toEqual(['welcomeBack']);
		expect(vary(39).secrets).toEqual([]);
		expect(vary(40).secrets).toEqual(['perfectDay']);
		expect(vary(50, {}, run(1, { correct: false })).secrets).toEqual([]);
		expect(vary(40, {}, run(1, { correct: false, day: 9 })).secrets).toEqual(['perfectDay']);
		const slugs = Object.keys(tools).slice(0, 8) as StatsEvent['tool'][];
		const mixed = slugs.reduce((stats, tool) => run(1, { tool }, stats), noStats);
		expect(mixed.secrets).toEqual(['allRounder']);
		expect(run(1, {}, mixed).secrets).toEqual(['allRounder']);
	});

	it('finds more secrets', () => {
		const missed = (count: number) => vary(count, { correct: false });
		expect(vary(10, {}, missed(3)).secrets).toEqual(['phoenix']);
		expect(vary(9, {}, missed(3)).secrets).toEqual([]);
		expect(vary(10, {}, missed(2)).secrets).toEqual([]);

		// The fourth day was a Sunday.
		const mistake = (day: number) => run(1, { correct: false, day, lastDay: day - 1 });
		expect(vary(59, { day: 3, lastDay: 2 }, mistake(3)).secrets).toEqual(['sundayShift']);
		expect(vary(58, { day: 3, lastDay: 2 }, mistake(3)).secrets).toEqual([]);
		expect(vary(59, { day: 4 }, mistake(4)).secrets).toEqual([]);

		expect(run(20).secrets).toEqual(['brokenRecord']);
		expect(run(19).secrets).toEqual([]);
		expect(vary(15, { difficulty: 'hard' }).secrets).toEqual(['ironNerves']);
		const interrupted = run(
			1,
			{ difficulty: 'hard', correct: false },
			vary(8, { difficulty: 'hard' })
		);
		expect(vary(14, { difficulty: 'hard' }, interrupted).secrets).toEqual([]);
		expect(run(1, { speed: 0.1 }).secrets).toEqual(['reflex']);
		expect(run(1, { speed: 0.1, correct: false }).secrets).toEqual([]);
		expect(run(1, { day: 365, lastDay: 364 }).secrets).toEqual(['newYear']);
		expect(run(1, { hour: 22 }, run(1, { hour: 7 })).secrets).toEqual(['roundTheClock']);
		expect(run(1, { hour: 22, day: 11 }, run(1, { hour: 7 })).secrets).toEqual([]);
		expect(run(1, { hour: 23, goal: true }).secrets).toEqual(['buzzerBeater']);
	});

	it('finds the secrets of runs', () => {
		const result = { day: 10, type: 'stress', correct: 30, time: 60_000, target: 900_000 } as const;
		const of = (changes: Partial<RunResult>) =>
			addRunToStats(noStats, { ...result, ...changes }).secrets;
		expect(of({})).toEqual(['unbreakable']);
		expect(of({ correct: 29 })).toEqual([]);
		expect(of({ type: 'cold' })).toEqual([]);
		expect(of({ correct: 3, time: 909_999 })).toEqual(['photoFinish']);
	});
});

describe('recently reached levels', () => {
	it('shows the newest first, and those without a day last', () => {
		const { earned, log } = parseAchievements({
			earned: { exercises: 2, quests: 1, streak: 1 },
			log: [
				{ id: 'exercises', level: 1, day: 100 },
				{ id: 'quests', level: 1, day: 101 },
				{ id: 'exercises', level: 2, day: 105 },
				{ id: 'unknown', level: 1, day: 106 },
				'broken'
			]
		});
		expect(log).toHaveLength(3);
		expect(recentlyReached(earned, log)).toEqual([
			{ id: 'exercises', level: 2, day: 105 },
			{ id: 'quests', level: 1, day: 101 },
			{ id: 'streak', level: 1, day: undefined }
		]);
	});
});
