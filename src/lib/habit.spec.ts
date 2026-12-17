import { expect, it } from 'vitest';
import {
	defaultGoal,
	goalFor,
	minimumGoal,
	minimumOn,
	minimumRaisedOn,
	noStreak,
	settle,
	withToday
} from './habit';

/** Every second day is a learning day. */
const learningDays = (first: number, count: number) =>
	Array.from({ length: count }, (_, index) => first + index).filter((day) => day % 2 === 0);
const practiced = (...days: number[]) =>
	Object.fromEntries(days.map((day) => [day, minimumOn(day)]));
const evenDays = (count: number) => Array.from({ length: count }, (_, index) => 2 * (index + 1));

it('counts learning days, and ignores free days', () => {
	const streak = settle(noStreak(0), practiced(2, 4, 5, 6), learningDays, 8);
	expect(streak).toMatchObject({ settled: 7, current: 3, longest: 3 });
	expect(settle(streak, {}, learningDays, 8)).toBe(streak);
});

it('needs the minimum goal, and is lost without a freeze', () => {
	const counts = { ...practiced(2, 4), 6: minimumOn(6) - 1 };
	expect(settle(noStreak(0), counts, learningDays, 7)).toMatchObject({ current: 0, longest: 2 });
});

it('earns a freeze after seven learning days, which saves one missed day', () => {
	const counts = practiced(...evenDays(7), 18);
	expect(settle(noStreak(0), counts, learningDays, 15)).toMatchObject({ current: 7, freezes: 1 });
	expect(settle(noStreak(0), counts, learningDays, 19)).toMatchObject({
		current: 8,
		freezes: 0,
		frozen: [16]
	});
	expect(settle(noStreak(0), counts, learningDays, 21)).toMatchObject({ current: 0, longest: 8 });
});

it('gives the same result no matter how often it is settled', () => {
	const counts = practiced(...evenDays(8), 20, 22);
	let daily = noStreak(0);
	for (let today = 1; today <= 30; today++) daily = settle(daily, counts, learningDays, today);
	expect(daily).toEqual(settle(noStreak(0), counts, learningDays, 30));
});

it('counts today once the minimum is reached, and never against the streak', () => {
	const streak = settle(noStreak(0), practiced(2, 4), learningDays, 6);
	expect(withToday(streak, 6, true, minimumOn(6) - 1).current).toBe(2);
	expect(withToday(streak, 6, true, minimumOn(6)).current).toBe(3);
	expect(withToday(streak, 6, false, 100).current).toBe(2);
});

it('keeps days from before the minimum was raised', () => {
	const everyDay = (first: number, count: number) =>
		Array.from({ length: count }, (_, index) => first + index);
	const start = minimumRaisedOn - 2;
	const counts = { [start]: 10, [start + 1]: 10, [start + 2]: minimumGoal };
	const streak = settle(noStreak(start - 1), counts, everyDay, start + 3);
	expect(streak.current).toBe(3);
	const tooFew = { ...counts, [start + 2]: minimumGoal - 1 };
	expect(settle(noStreak(start - 1), tooFew, everyDay, start + 3).current).toBe(0);
});

it('uses the suggested pace as the goal, but never less than a normal day', () => {
	expect(goalFor([])).toBe(defaultGoal);
	expect(goalFor([30, 47])).toBe(77);
	expect(goalFor([5])).toBe(defaultGoal);
});
