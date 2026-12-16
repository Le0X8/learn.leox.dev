import { expect, it } from 'vitest';
import { suggestPace } from './pacing';
import { noAttempts } from './practice';

const open = (count: number, days = 3) =>
	Array.from({ length: count }, () => ({ answers: 3 * days, days }));
const mastered = (day: number) => ({ answers: 0, days: 0, review: { day, interval: 7 } });

it('spreads the topics over the learning days, each on several ones', () => {
	// Too short for repetitions
	expect(suggestPace(open(10), [100, 102, 104, 105], 105, noAttempts)).toEqual({
		topics: 8,
		exercises: 23,
		reachable: true
	});
});

it('counts the repetitions until the goal', () => {
	// Mastered on day 100: lasts until 107, then until 128.
	expect(suggestPace(open(1, 1), [100], 107, noAttempts)?.exercises).toBe(3);
	expect(suggestPace(open(1, 1), [100], 108, noAttempts)?.exercises).toBe(4);
	expect(suggestPace(open(1, 1), [100], 129, noAttempts)?.exercises).toBe(5);
	expect(suggestPace([mastered(98)], [100], 105, noAttempts)?.exercises).toBe(0);
	expect(suggestPace([mastered(98)], [100], 106, noAttempts)).toEqual({
		topics: 0,
		exercises: 1,
		reachable: true
	});
});

it('does not lower the goal of the day with every answer', () => {
	const done = { correct: 3, slow: 0, failed: 0 };
	expect(suggestPace([...open(3, 1), mastered(100)], [100, 101], 101, done)?.exercises).toBe(
		suggestPace(open(4, 1), [100, 101], 101, noAttempts)?.exercises
	);
});

it('notices if there are not enough days', () => {
	expect(suggestPace(open(1), [100, 101], 101, noAttempts)?.reachable).toBe(false);
	expect(suggestPace(open(3), [], 100, noAttempts)).toBeUndefined();
});
