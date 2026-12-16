import { describe, expect, it } from 'vitest';
import {
	addAttempt,
	addReview,
	addToDay,
	attemptsUntilSolid,
	dayStreak,
	firstInterval,
	forgottenAfter,
	lastDays,
	maxInterval,
	median,
	parseDays,
	parseRecent,
	parseReview,
	pickArea,
	rate,
	rateNow,
	recentLimit,
	weight,
	type Recent
} from './practice';

const attempts = (pattern: string): Recent => [...pattern].map((char) => char === '+');

describe('rating', () => {
	it.each([
		['', 'unrated'],
		['++', 'unrated'],
		['+++', 'solid'],
		['-', 'weak'],
		['-+++', 'weak'],
		['-++++', 'solid'],
		['+++++++-', 'solid'],
		['++++++--', 'weak']
	])('rates "%s" as %s', (pattern, expected) => {
		expect(rate(attempts(pattern))).toBe(expected);
	});

	it('recovers from a fully failed history', () => {
		let recent = attempts('-'.repeat(recentLimit));
		for (let i = 0; i < recentLimit - 1; i++) {
			expect(rate(recent)).toBe('weak');
			recent = addAttempt(recent, true);
		}
		expect(rate(recent)).toBe('solid');
		expect(recent).toHaveLength(recentLimit);
	});

	it.each([
		['', 3],
		['++', 1],
		['+++', 0],
		['-', 4],
		['-'.repeat(recentLimit), 7]
	])('counts the attempts until "%s" is solid', (pattern, expected) => {
		expect(attemptsUntilSolid(attempts(pattern))).toBe(expected);
	});

	it('weighs every weak area above unrated, and unrated above solid', () => {
		expect(weight(attempts('++++++--'))).toBeGreaterThan(weight([]));
		expect(weight([])).toBeGreaterThan(weight(attempts('+++')));
		expect(weight(attempts('--'))).toBeGreaterThan(weight(attempts('+-')));
	});
});

describe('repetition', () => {
	const solid = attempts('+++');

	it('lets solid areas become due and then forgotten', () => {
		const review = { day: 100, interval: 7 };
		expect(rateNow(solid, review, 107)).toBe('solid');
		expect(rateNow(solid, review, 108)).toBe('due');
		expect(rateNow(solid, review, 107 + forgottenAfter)).toBe('due');
		expect(rateNow(solid, review, 108 + forgottenAfter)).toBe('forgotten');
	});

	it('forgets areas in progress, but not how untried ones are rated', () => {
		const review = { day: 100, interval: 7 };
		expect(rateNow(attempts('--'), review, 100 + forgottenAfter)).toBe('weak');
		expect(rateNow(attempts('--'), review, 101 + forgottenAfter)).toBe('forgotten');
		expect(rateNow([], undefined, 500)).toBe('unrated');
		expect(rateNow(solid, undefined, 500)).toBe('solid');
	});

	it('lasts longer with every spaced repetition', () => {
		let review = addReview(undefined, true, 100);
		expect(review).toEqual({ day: 100, interval: firstInterval });
		// Cramming doesn't count.
		for (let i = 0; i < 10; i++) review = addReview(review, true, 100);
		expect(review.interval).toBe(7);
		review = addReview(review, true, 107);
		expect(review).toEqual({ day: 107, interval: 21 });
		expect(addReview(review, true, 500).interval).toBe(maxInterval);
		expect(addReview(review, false, 110)).toEqual({ day: 110, interval: firstInterval });
	});

	it('asks for due areas more often than for solid ones', () => {
		expect(weight(solid, 'due')).toBeGreaterThan(weight(solid, 'solid'));
	});

	it('drops invalid stored values', () => {
		for (const value of [undefined, null, 'x', {}, { day: 1.5, interval: 7 }, { day: 3 }])
			expect(parseReview(value)).toBeUndefined();
		expect(parseReview({ day: 3, interval: 1e6 })).toEqual({ day: 3, interval: maxInterval });
	});
});

describe('pickArea', () => {
	const history = { weak: attempts('--------'), solid: attempts('++++++++') };
	const areas = ['solid', 'weak'] as const;

	it('picks in proportion to the weights', () => {
		const steps = 900;
		const picks = Array.from({ length: steps }, (_, i) =>
			pickArea(
				areas,
				(area) => weight(history[area]),
				() => i / steps
			)
		);
		// Weights 1 : 8
		expect(picks.filter((area) => area === 'weak')).toHaveLength(800);
	});

	it('always returns an area', () => {
		expect(
			pickArea(
				areas,
				() => 3,
				() => 0
			)
		).toBe('solid');
		expect(
			pickArea(
				areas,
				() => 3,
				() => 1 - Number.EPSILON
			)
		).toBe('weak');
	});
});

it('drops invalid stored attempts', () => {
	expect(parseRecent('nope')).toEqual([]);
	expect(parseRecent([true, 1, null, false])).toEqual([true, false]);
	expect(parseRecent(Array(50).fill(true))).toHaveLength(recentLimit);
});

describe('days', () => {
	const at = (day: number) => new Date(2026, 2, day, 23, 59);

	it('counts attempts per local day and fills gaps', () => {
		let days = addToDay({}, 'correct', 1000.4, at(1));
		days = addToDay(days, 'failed', 2000, at(1));
		days = addToDay(days, 'slow', 3000, at(3));
		expect(
			lastDays(days, 4, at(3)).map(({ date, correct, slow, failed, times }) => [
				date.getDate(),
				correct,
				slow,
				failed,
				times
			])
		).toEqual([
			[28, 0, 0, 0, []],
			[1, 1, 0, 1, [1000]],
			[2, 0, 0, 0, []],
			[3, 0, 1, 0, [3000]]
		]);
	});

	it('drops invalid and very old days', () => {
		expect(parseDays(null)).toEqual({});
		expect(
			parseDays({ '2026-03-01': { correct: 1, failed: 2 }, '2026-03-02': null, x: { correct: 1 } })
		).toEqual({ '2026-03-01': { correct: 1, slow: 0, failed: 2, times: [] } });
		let days = {};
		for (let day = 1; day <= 400; day++) days = addToDay(days, 'correct', undefined, at(day));
		expect(Object.keys(days)).toHaveLength(366);
		expect(days).not.toHaveProperty('2026-03-01');
	});
});

it('counts day streaks across today and yesterday', () => {
	const at = (day: number) => new Date(2026, 2, day, 12);
	const practiced = (...dates: number[]) =>
		dates.reduce((days, day) => addToDay(days, 'failed', undefined, at(day)), {});
	expect(dayStreak({}, at(10))).toBe(0);
	expect(dayStreak(practiced(10), at(10))).toBe(1);
	expect(dayStreak(practiced(6, 8, 9, 10), at(10))).toBe(3);
	expect(dayStreak(practiced(8, 9), at(10))).toBe(2);
	expect(dayStreak(practiced(7, 8), at(10))).toBe(0);
});

it('computes medians', () => {
	expect(median([])).toBeUndefined();
	expect(median([30, 10, 20])).toBe(20);
	expect(median([40, 10, 20, 30])).toBe(25);
});
