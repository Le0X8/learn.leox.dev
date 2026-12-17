/** The activity calendar: a year of practice. Pure functions, with days as in `planner.ts`. */
import { defaultGoal, minimumOn, type DayCounts } from './habit';
import { formatDay, weekday } from './planner';

/** A year, and the week in which it started. */
export const calendarWeeks = 53;

/** From nothing to far more than the daily goal. */
export const activityLevels = [
	'No exercises',
	'Some exercises',
	'Minimum reached',
	'Daily goal reached',
	'1.5 times the goal'
] as const;

/** Index in `activityLevels`. */
export function activityLevel(day: number, count: number): number {
	if (!count) return 0;
	if (count >= 1.5 * defaultGoal) return 4;
	if (count >= defaultGoal) return 3;
	return count >= minimumOn(day) ? 2 : 1;
}

export interface CalendarWeek {
	monday: number;
	/** Monday to Sunday, without days in the future. */
	days: number[];
	/** Short name, above the first week that starts in a month. */
	month?: string;
}

export function calendar(today: number): CalendarWeek[] {
	const first = today - weekday(today) - 7 * (calendarWeeks - 1);
	const month = (day: number) => formatDay(day, { month: 'short' });
	return Array.from({ length: calendarWeeks }, (_, index) => {
		const monday = first + 7 * index;
		return {
			monday,
			days: Array.from({ length: 7 }, (_, offset) => monday + offset).filter((day) => day <= today),
			month: index && month(monday) !== month(monday - 7) ? month(monday) : undefined
		};
	});
}

export function yearSummary(weeks: readonly CalendarWeek[], counts: DayCounts) {
	const practiced = weeks.flatMap(({ days }) => days).filter((day) => counts[day]);
	return {
		days: practiced.length,
		exercises: practiced.reduce((sum, day) => sum + counts[day], 0)
	};
}
