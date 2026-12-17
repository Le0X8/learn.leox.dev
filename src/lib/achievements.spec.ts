import { describe, expect, it } from 'vitest';
import {
	addEarned,
	addToStats,
	leveled,
	leveledIds,
	levelOf,
	noStats,
	parseAchievements,
	ringStyleIds,
	ringStyles,
	secretIds,
	starsFor,
	totalStars,
	unlockedBetween,
	type Earned,
	type Stats,
	type StatsEvent,
	type Values
} from './achievements';
import { courses, tools } from './catalog';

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
	expect(starsFor('mastered', 3)).toBe(35);
	expect(totalStars({ mastered: 2, nightOwl: 1 }, { quests: 4, boards: 1 })).toBe(15 + 25 + 4 + 2);
	const everything: Earned = Object.fromEntries<number>([
		...leveledIds.map((id) => [id, 5] as const),
		...secretIds.map((id) => [id, 1] as const)
	]);
	for (const id of ringStyleIds)
		expect(ringStyles[id].stars).toBeLessThan(totalStars(everything, noStats));
	expect(unlockedBetween(49, 150)).toEqual(['ocean', 'ember']);
	expect(unlockedBetween(50, 149)).toEqual([]);
});

describe('stats', () => {
	const event: StatsEvent = {
		tool: 'tcp-trainer',
		topic: 'a',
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

	it('finds the secrets', () => {
		expect(run(1).secrets).toEqual([]);
		expect(run(1, { hour: 6 }).secrets).toEqual(['earlyBird']);
		expect(run(1, { hour: 0 }).secrets).toEqual(['nightOwl']);
		expect(run(1, { lastDay: -4 }).secrets).toEqual(['welcomeBack']);
		expect(run(39).secrets).toEqual([]);
		expect(run(40).secrets).toEqual(['perfectDay']);
		expect(run(50, {}, run(1, { correct: false })).secrets).toEqual([]);
		expect(run(40, {}, run(1, { correct: false, day: 9 })).secrets).toEqual(['perfectDay']);
		const slugs = Object.keys(tools).slice(0, 8) as StatsEvent['tool'][];
		const mixed = slugs.reduce((stats, tool) => run(1, { tool }, stats), noStats);
		expect(mixed.secrets).toEqual(['allRounder']);
		expect(run(1, {}, mixed).secrets).toEqual(['allRounder']);
	});
});
