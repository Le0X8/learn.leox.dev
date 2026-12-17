/**
 * Daily goal and learning day streak. Pure functions, see `habit.svelte.ts` for the saved data.
 * Days are numbered as in `planner.ts`.
 */

import { parseDay } from './planner';

/**
 * Full goal of a day, unless the exams need more. A normal day is 45 minutes of practice, and the
 * target time of a typical exercise is 45 seconds.
 */
export const defaultGoal = 60;

/** Exercises that keep the streak alive: half of a normal day, so that a bad one still counts. */
export const minimumGoal = 30;

/** The minimum was lower at first. Days from back then still count. */
const firstMinimum = 10;
export const minimumRaisedOn = parseDay('2026-12-18')!;
export const minimumOn = (day: number) => (day < minimumRaisedOn ? firstMinimum : minimumGoal);

/** Learning days in a row that earn a freeze, which saves the streak on a missed day. */
export const daysPerFreeze = 7;

export interface Streak {
	/** Everything up to this day is already part of the numbers below. */
	settled: number;
	/** Learning days in a row with at least the minimum goal. Free days don't matter. */
	current: number;
	longest: number;
	/** Unused ones. */
	freezes: number;
	/** The last missed days that a freeze was used for. */
	frozen: readonly number[];
}

export const noStreak = (settled: number): Streak => ({
	settled,
	current: 0,
	longest: 0,
	freezes: 0,
	frozen: []
});

/** Adds a learning day. */
export function addLearningDay(streak: Streak, day: number, reached: boolean): Streak {
	if (reached) {
		const current = streak.current + 1;
		return {
			...streak,
			settled: day,
			current,
			longest: Math.max(streak.longest, current),
			freezes: streak.freezes + (current % daysPerFreeze === 0 ? 1 : 0)
		};
	}
	if (streak.current && streak.freezes)
		return {
			...streak,
			settled: day,
			freezes: streak.freezes - 1,
			frozen: [...streak.frozen, day].slice(-daysPerFreeze)
		};
	return { ...streak, settled: day, current: 0 };
}

/** Exercises finished by day number. */
export type DayCounts = Readonly<Record<number, number>>;

/** Adds all learning days before today. Today isn't over yet, so it can't break anything. */
export function settle(
	streak: Streak,
	counts: DayCounts,
	/** Learning days from the first to the last of the given days. */
	learningDays: (first: number, count: number) => readonly number[],
	today: number
): Streak {
	const first = streak.settled + 1;
	if (first >= today) return streak;
	const settled = learningDays(first, today - first).reduce(
		(current, day) => addLearningDay(current, day, (counts[day] ?? 0) >= minimumOn(day)),
		streak
	);
	return { ...settled, settled: today - 1 };
}

/** The streak as it is shown today: reaching the minimum counts immediately. */
export const withToday = (streak: Streak, today: number, learningDay: boolean, count: number) =>
	learningDay && streak.settled < today && count >= minimumOn(today)
		? addLearningDay(streak, today, true)
		: streak;

/** The suggested pace of the courses with an exam, but never less than on a normal day. */
export const goalFor = (paces: readonly number[]) =>
	Math.max(
		defaultGoal,
		paces.reduce((sum, pace) => sum + pace, 0)
	);
