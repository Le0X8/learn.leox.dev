import { expect, it } from 'vitest';
import { activityLevel, calendar, calendarWeeks, yearSummary } from './activity';
import { parseDay } from './planner';

const today = parseDay('2027-01-06')!; // Wednesday

it('covers a year of whole weeks up to today', () => {
	const weeks = calendar(today);
	expect(weeks).toHaveLength(calendarWeeks);
	expect(weeks.at(-1)).toMatchObject({ monday: today - 2, days: [today - 2, today - 1, today] });
	expect(weeks[0].days).toHaveLength(7);
	expect(weeks[0].days[0]).toBeLessThanOrEqual(today - 365);
	expect(weeks.at(-1)!.month).toBe('Jan');
	expect(weeks.filter(({ month }) => month)).toHaveLength(12);
});

it('measures days by the minimum and the goal', () => {
	expect([0, 1, 29, 30, 59, 60, 89, 90].map((count) => activityLevel(today, count))).toEqual([
		0, 1, 1, 2, 2, 3, 3, 4
	]);
	// The minimum was lower back then.
	expect(activityLevel(parseDay('2026-12-01')!, 10)).toBe(2);
});

it('adds up the days of the calendar', () => {
	const counts = { [today]: 5, [today - 10]: 20, [today - 500]: 100 };
	expect(yearSummary(calendar(today), counts)).toEqual({ days: 2, exercises: 25 });
});
