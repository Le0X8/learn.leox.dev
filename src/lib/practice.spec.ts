import { describe, expect, it } from 'vitest';
import {
	addAttempt,
	addToDay,
	dayStreak,
	lastDays,
	median,
	parseDays,
	parseRecent,
	pickArea,
	rate,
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

	it('weighs every weak area above unrated, and unrated above solid', () => {
		expect(weight(attempts('++++++--'))).toBeGreaterThan(weight([]));
		expect(weight([])).toBeGreaterThan(weight(attempts('+++')));
		expect(weight(attempts('--'))).toBeGreaterThan(weight(attempts('+-')));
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
				(area) => history[area],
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
				() => [],
				() => 0
			)
		).toBe('solid');
		expect(
			pickArea(
				areas,
				() => [],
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
