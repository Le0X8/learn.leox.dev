import { parseAchievements, totalStars } from './achievements';
import { isWeak, daysForMastery } from './mastery';
import { parseDays, parseRecent, totalAttempts } from './practice';

/** Summary of saved data that isn't loaded, to compare two versions of it. */
export interface MemoryStats {
	exercises: number;
	/** As of the last practice, without what faded since then. */
	mastered: number;
	started: number;
	days: number;
	stars: number;
	/** YYYY-MM-DD */
	lastDay?: string;
}

const values = (value: unknown): unknown[] =>
	typeof value === 'object' && value !== null ? Object.values(value) : [];

/** `data` is what backups contain. Anything invalid counts as nothing. */
export function memoryStats(data: Readonly<Record<string, unknown>>): MemoryStats {
	const progress = Object.entries(data)
		.filter(([key]) => key.endsWith(':progress'))
		.map(([, value]) => (value ?? {}) as Partial<Record<string, unknown>>);
	const topics = progress
		.flatMap(({ topics }) => values(topics).flatMap(values))
		.map((value) => (value ?? {}) as { recent?: unknown; flawlessDays?: unknown })
		.map(({ recent, flawlessDays }) => ({
			recent: parseRecent(recent),
			flawless: Array.isArray(flawlessDays) ? flawlessDays.length : 0
		}));
	const exercises = progress
		.flatMap(({ scores }) => values(scores))
		.flatMap((score) => {
			const { correct, slow, failed } = (score ?? {}) as Partial<Record<string, number>>;
			const total = totalAttempts({
				correct: correct ?? 0,
				slow: slow ?? 0,
				failed: failed ?? 0
			});
			return Number.isSafeInteger(total) ? [total] : [];
		});
	const days = [...new Set(progress.flatMap(({ days }) => Object.keys(parseDays(days))))].sort();
	const { earned, stats } = parseAchievements(data.achievements);
	return {
		exercises: exercises.reduce((sum, count) => sum + count, 0),
		// Three flawless sets contain every question three times, so there is no need to count them.
		mastered: topics.filter((topic) => topic.flawless >= daysForMastery && !isWeak(topic)).length,
		started: topics.filter(({ recent }) => recent.length).length,
		days: days.length,
		stars: totalStars(earned, stats),
		lastDay: days.at(-1)
	};
}
