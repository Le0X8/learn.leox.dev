import { expect, it } from 'vitest';
import { suggestPace } from './pacing';
import { noAttempts } from './practice';

const untried = (count: number) => Array.from({ length: count }, () => ({ missing: 3 }));

it('spreads the open areas over the learning days', () => {
	// Too short for repetitions
	expect(suggestPace(untried(10), [100, 102, 104], 104, noAttempts)).toEqual({
		topics: 4,
		exercises: 10
	});
});

it('counts the repetitions until the goal', () => {
	// Learned on day 100: solid until 107, then until 128.
	expect(suggestPace(untried(1), [100], 107, noAttempts)?.exercises).toBe(3);
	expect(suggestPace(untried(1), [100], 108, noAttempts)?.exercises).toBe(4);
	expect(suggestPace(untried(1), [100], 129, noAttempts)?.exercises).toBe(5);
	const solid = { missing: 0, review: { day: 98, interval: 7 } };
	expect(suggestPace([solid], [100], 105, noAttempts)).toEqual({ topics: 0, exercises: 0 });
	expect(suggestPace([solid], [100], 106, noAttempts)).toEqual({ topics: 0, exercises: 1 });
});

it('does not lower the goal of the day with every answer', () => {
	const done = { correct: 3, slow: 0, failed: 0 };
	const solid = { missing: 0, review: { day: 100, interval: 7 } };
	expect(suggestPace([...untried(3), solid], [100, 101], 101, done)?.exercises).toBe(
		suggestPace(untried(4), [100, 101], 101, noAttempts)?.exercises
	);
});

it('has no suggestion without learning days', () => {
	expect(suggestPace(untried(3), [], 100, noAttempts)).toBeUndefined();
});
