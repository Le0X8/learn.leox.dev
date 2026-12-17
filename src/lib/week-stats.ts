/** Numbers of a week, for the calendar on the home page and the weekly review. */
import type { CourseSummaries } from './course-progress';
import { habit } from './habit.svelte';
import { parseDay, planDays } from './planner';
import { accuracy, sumCounts, sumDays, totalAttempts, type Days } from './practice';
import { schedule } from './schedule.svelte';
import { promotedIn, reviewedWeek } from './week';
import { weeks } from './week.svelte';

/** Counts of the week that starts on this Monday. */
export const countsOfWeek = (days: Days, monday: number) =>
	sumCounts(
		Object.entries(days)
			.filter(([key]) => {
				const day = parseDay(key)!;
				return day >= monday && day < monday + 7;
			})
			.map(([, counts]) => counts)
	);

/** Until today, as the rest of the week isn't over. */
export const learningDaysOfWeek = (monday: number, today: number) =>
	planDays(schedule.current, monday, Math.max(0, Math.min(7, today - monday + 1))).filter(
		({ courses, exams }) => courses.length && !exams.length
	);

export function weekStats(summaries: readonly CourseSummaries[], monday: number, today: number) {
	const tools = summaries
		.flatMap(({ tools }) => tools)
		.filter(({ tool }, index, all) => all.findIndex((other) => other.tool === tool) === index);
	const counts = countsOfWeek(sumDays(tools.map(({ summarize }) => summarize().days)), monday);
	const promoted = promotedIn(weeks.promotions, monday);
	const learningDays = learningDaysOfWeek(monday, today);
	const practiced = [0, 1, 2, 3, 4, 5, 6].filter((offset) => habit.counts[monday + offset]);
	const isRecent = monday >= reviewedWeek(today);
	return [
		{ label: 'Exercises', value: habit.total(monday, 7) },
		{ label: 'Correct at first try', value: totalAttempts(counts) ? accuracy(counts) : '–' },
		// The learning days of earlier weeks may have been others.
		isRecent && learningDays.length
			? {
					label: 'Learning days',
					value: `${learningDays.filter(({ day }) => habit.reached(day)).length}/${learningDays.length}`
				}
			: { label: 'Days with practice', value: `${practiced.length}/7` },
		{
			label: 'Topics mastered',
			// Tiers weren't logged from the start.
			value:
				isRecent || promoted.length
					? promoted.filter(({ tier }) => tier === 'mastered').length
					: '–'
		}
	];
}
