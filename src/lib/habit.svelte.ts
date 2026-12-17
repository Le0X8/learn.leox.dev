import { minimumOn, noStreak, settle, withToday, type DayCounts, type Streak } from './habit';
import { Persisted, storagePrefix } from './persisted.svelte';
import { currentDay, parseDay, planDays } from './planner';
import { parseDays, sumDays, totalAttempts } from './practice';
import { schedule } from './schedule.svelte';

interface Habit {
	/** Finished exercises of all tools. Never reset; old days are kept for statistics. */
	counts: DayCounts;
	streak: Streak;
	/** Last day on which the full goal was reached. */
	goalReached?: number;
}

/** Exercises from before there was a daily goal, taken from the progress of the tools. */
function earlierCounts(): DayCounts {
	if (typeof localStorage === 'undefined') return {};
	const days = Object.keys(localStorage)
		.filter((key) => key.startsWith(storagePrefix) && key.endsWith(':progress'))
		.map((key) => {
			try {
				const progress = JSON.parse(localStorage.getItem(key)!) as { days?: unknown } | null;
				return parseDays(progress?.days);
			} catch {
				return {};
			}
		});
	return Object.fromEntries(
		Object.entries(sumDays(days)).map(([key, day]) => [parseDay(key)!, totalAttempts(day)] as const)
	);
}

const asCount = (value: unknown) =>
	Number.isSafeInteger(value) ? Math.max(0, value as number) : 0;

const stored = new Persisted<Habit>('habit', (value) => {
	if (value === undefined || value === null) {
		const counts = value === null ? earlierCounts() : {};
		const first = Math.min(currentDay(), ...Object.keys(counts).map(Number));
		return { counts, streak: noStreak(first - 1) };
	}
	const { counts, streak, goalReached } = value as Partial<Record<keyof Habit, unknown>>;
	const { settled, current, longest, freezes, frozen } = (streak ?? {}) as Partial<
		Record<keyof Streak, unknown>
	>;
	return {
		counts: Object.fromEntries(
			Object.entries(counts ?? {}).filter(
				([day, count]) => /^\d+$/.test(day) && Number.isSafeInteger(count) && count > 0
			)
		),
		streak: {
			settled: Number.isSafeInteger(settled) ? (settled as number) : currentDay() - 1,
			current: asCount(current),
			longest: Math.max(asCount(longest), asCount(current)),
			freezes: asCount(freezes),
			frozen: Array.isArray(frozen)
				? frozen.filter((day): day is number => Number.isSafeInteger(day))
				: []
		},
		goalReached: Number.isSafeInteger(goalReached) ? (goalReached as number) : undefined
	};
});

/** Days with an exam are no learning days: nobody practices after it. */
const learningDays = (first: number, count: number) =>
	planDays(schedule.current, first, count)
		.filter(({ courses, exams }) => courses.length && !exams.length)
		.map(({ day }) => day);

export const habit = {
	get counts(): DayCounts {
		return stored.current.counts;
	},
	/** On any day so far. */
	get hasPractice(): boolean {
		return Object.keys(stored.current.counts).length > 0;
	},
	/**
	 * Adds the past days to the streak, with the learning days as they are planned now. Called when
	 * the site is opened, so changing the plan later can't change the past.
	 */
	settle() {
		const { counts, streak } = stored.current;
		const settled = settle(streak, counts, learningDays, currentDay());
		if (settled !== streak) stored.current = { ...stored.current, streak: settled };
	},
	/** Call this when an exercise is finished, right or wrong. Returns how many it are today. */
	record(): number {
		this.settle();
		const today = currentDay();
		const { counts } = stored.current;
		const count = (counts[today] ?? 0) + 1;
		stored.current = { ...stored.current, counts: { ...counts, [today]: count } };
		return count;
	},
	/** Remembers that the goal was reached, as it can still grow a little during the day. */
	finishGoal() {
		stored.current = { ...stored.current, goalReached: currentDay() };
	},
	on(today: number) {
		const { counts, streak, goalReached } = stored.current;
		const count = counts[today] ?? 0;
		const learningDay = learningDays(today, 1).length > 0;
		return {
			count,
			learningDay,
			/** Exercises that keep the streak. */
			minimum: minimumOn(today),
			goalReached: goalReached === today,
			/** Most exercises on one day. */
			bestDay: Math.max(0, ...Object.values(counts)),
			/** Last day with an exercise before today. */
			lastDay: Object.keys(counts)
				.map(Number)
				.findLast((day) => day < today),
			streak: withToday(streak, today, learningDay, count)
		};
	},
	/** Exercises on some days in a row. */
	total(first: number, count: number): number {
		const { counts } = stored.current;
		return Object.entries(counts)
			.filter(([day]) => Number(day) >= first && Number(day) < first + count)
			.reduce((sum, [, count]) => sum + count, 0);
	},
	/** Whether the minimum of a day was reached, however it was planned. */
	reached: (day: number) => (stored.current.counts[day] ?? 0) >= minimumOn(day),
	/** What became of a learning day; undefined if nothing did. */
	outcome(day: number): 'reached' | 'frozen' | undefined {
		const { counts, streak } = stored.current;
		if (streak.frozen.includes(day)) return 'frozen';
		return (counts[day] ?? 0) >= minimumOn(day) ? 'reached' : undefined;
	}
};
