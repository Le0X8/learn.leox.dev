/**
 * Decides which course is up on which day. Pure functions, see `schedule.svelte.ts` for the saved
 * settings. Days are numbered from 1970-01-01, so they can be added and compared.
 */

/** Length of the intensive training before an exam. */
export const intensiveDays = 14;

/** Longest block for one course while several exams are coming up; the shortest one is 2 days. */
const maxBlock = 3;

export interface Exam {
	course: string;
	day: number;
	/** Days of training before it, if not `intensiveDays`. */
	training?: number;
}

export interface Schedule {
	/** Courses by weekday, Monday first. */
	weekdays: readonly (readonly string[])[];
	exams: readonly Exam[];
}

export interface DayPlan {
	day: number;
	/** Usually one; empty if nothing is planned. */
	courses: readonly string[];
	/** Exam training replaces the usual learning days. */
	intensive: boolean;
	/** Courses with an exam on this day. */
	exams: readonly string[];
}

export const trainingDays = ({ training }: Pick<Exam, 'training'>) => training ?? intensiveDays;

const msPerDay = 86_400_000;

/** Day number of the local calendar day. */
export const dayNumber = (date: Date) =>
	Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / msPerDay;

export const currentDay = () => dayNumber(new Date());

/** For milliseconds like `Date.now()`. */
export const dayAt = (time: number) => dayNumber(new Date(time));

/** 0 to 23 */
export const currentHour = () => new Date().getHours();

/** For YYYY-MM-DD; undefined if there is no such day. */
export function parseDay(text: string): number | undefined {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
	const time = Date.parse(`${text}T00:00:00Z`);
	return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
		? time / msPerDay
		: undefined;
}

/** 0 is Monday. */
export const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;

/** German order, such as Monday, 08. February 2027. */
export function formatLongDay(day: number): string {
	const part = (options: Intl.DateTimeFormatOptions) => formatDay(day, options);
	return `${part({ weekday: 'long' })}, ${part({ day: '2-digit' })}. ${part({ month: 'long', year: 'numeric' })}`;
}

/** Such as Monday, 08. February 2027, 14:05 */
export function formatMoment(date: Date): string {
	const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
	return `${formatLongDay(dayNumber(date))}, ${time}`;
}

/** YYYY-MM-DD to DD.MM.YYYY */
export const toGermanDate = (date: string) => date.split('-').reverse().join('.');

/** DD.MM.YYYY (zeros are optional) to YYYY-MM-DD; undefined if there is no such day. */
export function fromGermanDate(text: string): string | undefined {
	const match = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(text.trim());
	if (!match) return undefined;
	const date = `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
	return parseDay(date) === undefined ? undefined : date;
}

export const formatDay = (day: number, options: Intl.DateTimeFormatOptions) =>
	new Date(day * msPerDay).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

/** Blocks of 2 to 3 days that fill `length` days (at least 2), the longer ones first. */
function blockLengths(length: number): number[] {
	const count = Math.ceil(length / maxBlock);
	return Array.from(
		{ length: count },
		(_, index) => Math.floor(length / count) + (index < length % count ? 1 : 0)
	);
}

/**
 * Courses by day, from two weeks before the first exam to the last one.
 *
 * - The day of an exam and the day before belong to its course. Exams on consecutive days share them.
 * - A training of up to 3 days is a single block that belongs to its course, too.
 * - The other days are split into blocks of 2 to 3 days, so that all courses with an exam in the next
 *   two weeks take turns and get about the same number of days.
 * - Only the dates matter, not today's date: the plan doesn't change while you follow it.
 */
export function planExams(exams: readonly Exam[]): Map<number, string[]> {
	const sorted = exams.toSorted((a, b) => a.day - b.day || a.course.localeCompare(b.course));
	const plan = new Map<number, string[]>();
	const assign = (day: number, course: string) => {
		const courses = plan.get(day) ?? [];
		if (!courses.includes(course)) plan.set(day, [...courses, course]);
	};
	for (const { course, day } of sorted) {
		assign(day - 1, course);
		assign(day, course);
	}
	for (const exam of sorted) {
		const training = trainingDays(exam);
		if (training > maxBlock) continue;
		// Backwards, until another exam is in the way.
		for (let day = exam.day - 2; day >= exam.day - training && !plan.has(day); day--)
			assign(day, exam.course);
	}

	const trainedOn = (day: number) =>
		sorted
			.filter((exam) => day <= exam.day && day >= exam.day - trainingDays(exam))
			.map(({ course }) => course);

	/** Runs of days that don't belong to an exam yet. Each one ends right before an exam's two days. */
	const gaps: { start: number; end: number }[] = [];
	const last = sorted.at(-1)?.day ?? 0;
	const first = Math.min(...sorted.map((exam) => exam.day - trainingDays(exam)));
	for (let day = first; day <= last; day++) {
		if (plan.has(day) || !trainedOn(day).length) continue;
		const open = gaps.at(-1);
		if (open?.end === day) open.end++;
		else gaps.push({ start: day, end: day + 1 });
	}

	/** Days per course. Those without an alternative count from the start, to balance the others. */
	const total = new Map(sorted.map(({ course }) => [course, 0]));
	const count = (course: string) => total.set(course, total.get(course)! + 1);
	for (const { start, end } of gaps)
		for (let day = start; day < end; day++) {
			const [only, ...others] = trainedOn(day);
			if (!others.length) count(only);
		}

	const fill = (start: number, end: number) => {
		// A single day can't be a block, so it extends the one of the next exam.
		const lengths = end - start === 1 ? [1] : blockLengths(end - start);
		let blockEnd = end;
		// Backwards, so that nothing but the start can collide with what is already planned.
		while (lengths.length) {
			const blockStart = blockEnd - lengths.pop()!;
			const options = trainedOn(blockStart);
			const next = plan.get(blockEnd) ?? [];
			const previous = plan.get(blockStart - 1) ?? [];
			const candidates =
				end - start === 1
					? [options.filter((course) => next.includes(course)), options]
					: [
							options.filter((course) => !next.includes(course) && !previous.includes(course)),
							options.filter((course) => !next.includes(course)),
							options
						];
			const course = candidates
				.find((courses) => courses.length)!
				.reduce((best, course) => (total.get(course)! < total.get(best)! ? course : best));
			for (let day = blockStart; day < blockEnd; day++) {
				assign(day, course);
				if (options.length > 1) count(course);
			}
			blockEnd = blockStart;
		}
	};

	for (const { start, end } of gaps) {
		// As long as there is only one course, there are no turns to take.
		let shared = start;
		while (shared < end && trainedOn(shared).length === 1) shared++;
		if (shared - start >= 2 && end - shared >= 2) {
			for (let day = start; day < shared; day++) assign(day, trainedOn(day)[0]);
			fill(shared, end);
		} else fill(start, end);
	}
	return plan;
}

/** The plan for `count` days from `first` on. */
export function planDays({ weekdays, exams }: Schedule, first: number, count: number): DayPlan[] {
	const training = planExams(exams);
	return Array.from({ length: count }, (_, index) => {
		const day = first + index;
		const intensive = training.get(day);
		return {
			day,
			courses: intensive ?? weekdays[weekday(day)],
			intensive: intensive !== undefined,
			exams: exams.filter((exam) => exam.day === day).map(({ course }) => course)
		};
	});
}
