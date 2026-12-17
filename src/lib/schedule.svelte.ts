import { favorites } from './favorites.svelte';
import { Persisted } from './persisted.svelte';
import { parseDay, type Schedule } from './planner';

/** By course slug. Entries of courses that don't exist or aren't bookmarked (anymore) are kept, but ignored. */
interface StoredSchedule {
	/** 0 is Monday. */
	learningDays: Record<string, number[]>;
	/** YYYY-MM-DD */
	exams: Record<string, string>;
}

const asEntries = (value: unknown) =>
	typeof value === 'object' && value !== null ? Object.entries(value) : [];

const isWeekday = (value: unknown) =>
	Number.isInteger(value) && Number(value) >= 0 && Number(value) < 7;

const stored = new Persisted<StoredSchedule>('schedule', (value) => {
	const { learningDays, exams } = (value ?? {}) as Partial<Record<keyof StoredSchedule, unknown>>;
	return {
		learningDays: Object.fromEntries(
			asEntries(learningDays).map(([course, days]) => [
				course,
				Array.isArray(days) ? days.filter(isWeekday) : []
			])
		),
		exams: Object.fromEntries(
			asEntries(exams).filter(
				(entry): entry is [string, string] =>
					typeof entry[1] === 'string' && parseDay(entry[1]) !== undefined
			)
		)
	};
});

export const schedule = {
	/** What the planner needs. Only bookmarked courses are planned; the others keep their settings. */
	get current(): Schedule {
		const courses = favorites.courses;
		const { learningDays, exams } = stored.current;
		return {
			weekdays: Array.from({ length: 7 }, (_, weekday) =>
				courses.map(({ slug }) => slug).filter((slug) => learningDays[slug]?.includes(weekday))
			),
			exams: courses.flatMap(({ slug, presentation }) =>
				exams[slug]
					? [{ course: slug, day: parseDay(exams[slug])!, training: presentation?.trainingDays }]
					: []
			)
		};
	},
	/** 0 is Monday. */
	learningDays(course: string): readonly number[] {
		return stored.current.learningDays[course] ?? [];
	},
	setLearningDays(course: string, days: readonly number[]) {
		const { learningDays } = stored.current;
		stored.current = {
			...stored.current,
			learningDays: { ...learningDays, [course]: days.toSorted((a, b) => a - b) }
		};
	},
	/** YYYY-MM-DD */
	exam(course: string): string | undefined {
		return stored.current.exams[course];
	},
	/** Undefined removes the exam. */
	setExam(course: string, date: string | undefined) {
		const exams = { ...stored.current.exams };
		if (date && parseDay(date) !== undefined) exams[course] = date;
		else delete exams[course];
		stored.current = { ...stored.current, exams };
	}
};
