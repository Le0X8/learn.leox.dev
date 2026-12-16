import type { Difficulty } from './trainer/exercise';

/**
 * Adaptive practice, shared by all tools: areas the user keeps failing come up more often
 * until their recent attempts are mostly correct again.
 */

/** Recent first attempts in one area, oldest first. */
export type Recent = readonly boolean[];

/** Result of a first attempt. Slow means correct, but over the target time (needs time tracking). */
export type Outcome = 'correct' | 'slow' | 'failed';

/** Every attempt is counted under exactly one outcome. */
export type Counts = Readonly<Record<Outcome, number>>;

export const noAttempts: Counts = { correct: 0, slow: 0, failed: 0 };

export function countAttempt<T extends Counts>(counts: T, outcome: Outcome): T {
	return { ...counts, [outcome]: counts[outcome] + 1 };
}

export function sumCounts(all: readonly Counts[]): Counts {
	return all.reduce(
		(sum, { correct, slow, failed }) => ({
			correct: sum.correct + correct,
			slow: sum.slow + slow,
			failed: sum.failed + failed
		}),
		noAttempts
	);
}

export function totalAttempts(counts: Counts): number {
	return counts.correct + counts.slow + counts.failed;
}

/** Share of first attempts that were correct, however long they took. Needs at least one attempt. */
export function accuracy(counts: Counts): string {
	return `${Math.round((1 - counts.failed / totalAttempts(counts)) * 100)}%`;
}

export interface WeakArea {
	/** Display name of the exercise kind. */
	name: string;
	difficulty: Difficulty;
}

/** What an exercise tool reports about itself outside its own page, e.g. on the home page. */
export interface PracticeSummary {
	counts: Counts;
	streak: number;
	/** Areas rated weak, the most failed first. */
	weakAreas: WeakArea[];
	/** In progress means tried, but not (or no longer) rated solid. Includes the weak areas. */
	areas: { solid: number; inProgress: number; total: number };
	days: Days;
	/** Median of recent correct first attempts in milliseconds, if any were timed. */
	medianTime?: number;
}

export type Rating = 'unrated' | 'weak' | 'solid';

/** Only this many attempts count, so old failures don't haunt an area forever. */
export const recentLimit = 8;

/** Highest share of recent failures that still counts as solid (1 of 5 to 8). */
const toleratedFailures = 0.2;

/** Failure-free attempts needed before an area is trusted. */
const minAttempts = 3;

export function addAttempt(recent: Recent, correct: boolean): Recent {
	return [...recent, correct].slice(-recentLimit);
}

export function parseRecent(stored: unknown): Recent {
	if (!Array.isArray(stored)) return [];
	return stored.filter((entry) => typeof entry === 'boolean').slice(-recentLimit);
}

export function failureRate(recent: Recent): number {
	return recent.length ? recent.filter((correct) => !correct).length / recent.length : 0;
}

export function rate(recent: Recent): Rating {
	if (failureRate(recent) > toleratedFailures) return 'weak';
	return recent.length < minAttempts ? 'unrated' : 'solid';
}

/** Relative chance of being asked: solid 1, unrated 3, weak from about 3 up to 8. */
export function weight(recent: Recent): number {
	const rating = rate(recent);
	if (rating === 'weak') return 2 + 6 * failureRate(recent);
	return rating === 'unrated' ? 3 : 1;
}

/** Picks an area at random, favouring the ones that need practice. */
export function pickArea<T>(
	areas: readonly T[],
	recentOf: (area: T) => Recent,
	rng: () => number = Math.random
): T {
	const weights = areas.map((area) => weight(recentOf(area)));
	let remaining = rng() * weights.reduce((sum, value) => sum + value, 0);
	const index = weights.findIndex((value) => (remaining -= value) < 0);
	return areas.at(index)!;
}

/** First attempts of one day, with the durations of the timed correct ones in milliseconds. */
export type Day = Counts & { readonly times: readonly number[] };

/** Keyed by local calendar day, YYYY-MM-DD. */
export type Days = Readonly<Record<string, Day>>;

const emptyDay: Day = { ...noAttempts, times: [] };

/** Limits that keep the stored data from growing forever. */
const storedDays = 366;
const storedTimesPerDay = 50;

export function dayKey(date: Date): string {
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function keepNewest(days: Days): Days {
	return Object.fromEntries(
		Object.entries(days)
			.sort(([a], [b]) => a.localeCompare(b))
			.slice(-storedDays)
	);
}

export function addToDay(days: Days, outcome: Outcome, time?: number, now = new Date()): Days {
	const key = dayKey(now);
	const day = countAttempt(days[key] ?? emptyDay, outcome);
	const times = outcome === 'failed' || time === undefined ? day.times : [...day.times, time];
	return keepNewest({
		...days,
		[key]: { ...day, times: times.map(Math.round).slice(-storedTimesPerDay) }
	});
}

/** Adds up the days of several tools. */
export function sumDays(all: readonly Days[]): Days {
	const sum: Record<string, Day> = {};
	for (const days of all)
		for (const [key, day] of Object.entries(days)) {
			const { times } = sum[key] ?? emptyDay;
			sum[key] = {
				...sumCounts([sum[key] ?? emptyDay, day]),
				times: [...times, ...day.times]
			};
		}
	return sum;
}

export function parseDays(stored: unknown): Days {
	if (typeof stored !== 'object' || stored === null) return {};
	const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
	return keepNewest(
		Object.fromEntries(
			Object.entries(stored as Record<string, Partial<Day> | null>)
				// Days stored by older versions lack slow attempts and times.
				.map(([key, day]) => {
					const { correct, slow, failed, times } = { ...emptyDay, ...day };
					const parsed = { correct, slow, failed, times: parseTimes(times, storedTimesPerDay) };
					return [key, parsed] as const;
				})
				.filter(
					([key, day]) =>
						/^\d{4}-\d{2}-\d{2}$/.test(key) &&
						totalAttempts(day) > 0 &&
						[day.correct, day.slow, day.failed].every(isCount)
				)
		)
	);
}

/** The last `count` days up to today, oldest first, including days without attempts. */
export function lastDays(days: Days, count: number, now = new Date()) {
	return Array.from({ length: count }, (_, index) => {
		const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - index));
		return { date, ...(days[dayKey(date)] ?? emptyDay) };
	});
}

/** Consecutive days with attempts. Today only adds to it: the streak isn't lost until midnight. */
export function dayStreak(days: Days, now = new Date()): number {
	const practiced = lastDays(days, storedDays, now).map((day) => totalAttempts(day) > 0);
	const today = practiced.pop();
	const gap = practiced.lastIndexOf(false);
	return practiced.length - 1 - gap + (today ? 1 : 0);
}

export function parseTimes(stored: unknown, limit = recentLimit): readonly number[] {
	if (!Array.isArray(stored)) return [];
	return stored
		.filter((time): time is number => typeof time === 'number' && time >= 0)
		.slice(-limit);
}

export function addTime(times: readonly number[], time: number): readonly number[] {
	return [...times, Math.round(time)].slice(-recentLimit);
}

/** Unlike the mean, not thrown off by the one exercise you left open over lunch. */
export function median(values: readonly number[]): number | undefined {
	const sorted = values.toSorted((a, b) => a - b);
	const middle = sorted.length >> 1;
	return sorted.length % 2
		? sorted[middle]
		: sorted.length
			? (sorted[middle - 1] + sorted[middle]) / 2
			: undefined;
}
