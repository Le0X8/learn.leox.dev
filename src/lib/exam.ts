/**
 * Mock exams: a fixed time, points per question, and no solutions before handing in. Pure functions,
 * see `exams.svelte.ts` for the saved ones.
 */
import { courseTools, tools, type Course, type ToolSlug } from './catalog';
import { pickArea } from './practice';
import type { QuestTool } from './quests';
import {
	check,
	fieldsOf,
	levels,
	randomSeed,
	type Difficulty,
	type Exercise,
	type ExerciseRef,
	type Rng
} from './trainer/exercise';

/** One point per minute, as usual. */
export const examMinutes = 90;
export const examPoints = 90;

/** Share of each difficulty, as far as there are topics for it. */
const mix: Record<Difficulty, number> = { easy: 2, medium: 5, hard: 3 };

export interface ExamQuestion extends ExerciseRef {
	tool: ToolSlug;
	/** Display name of the kind. */
	name: string;
	points: number;
}

/** By field, as typed. */
export type ExamAnswers = Readonly<Record<string, string>>;

export interface ExamPaper {
	course: string;
	/** Milliseconds, like `Date.now()`. */
	startedAt: number;
	questions: readonly ExamQuestion[];
	/** By position of the question. */
	answers: readonly ExamAnswers[];
	/** Points by position. Missing until it is handed in. */
	earned?: readonly number[];
}

export interface ExamResult {
	course: string;
	/** As in `planner.ts`. */
	day: number;
	points: number;
	total: number;
	/** Milliseconds */
	time: number;
}

export const deadline = ({ startedAt }: Pick<ExamPaper, 'startedAt'>) =>
	startedAt + examMinutes * 60_000;

/**
 * Questions about all tools of a course, in the order of its groups. A question is worth its target
 * time in minutes, and tools with longer exercises get more points. No topic comes up twice.
 */
export function planExam(
	course: Course,
	candidates: readonly Pick<QuestTool, 'tool' | 'topics'>[],
	rng: Rng = Math.random
): ExamQuestion[] {
	let open = candidates.flatMap(({ tool, topics }) =>
		topics.map(({ kind, name, difficulty, target }) => ({
			tool,
			kind,
			name,
			difficulty,
			points: Math.max(1, Math.round(target / 60_000))
		}))
	);
	const chosen: ExamQuestion[] = [];
	/** Picks questions for up to this many points. Returns what is left. */
	const draw = (points: number, isWanted: (tool: ToolSlug) => boolean) => {
		for (;;) {
			const fitting = open.filter((topic) => isWanted(topic.tool) && topic.points <= points);
			if (!fitting.length) return points;
			const available = levels.filter((level) =>
				fitting.some(({ difficulty }) => difficulty === level)
			);
			const level = pickArea(available, (level) => mix[level], rng);
			const topic = pickArea(
				fitting.filter(({ difficulty }) => difficulty === level),
				// Longer ones are more like the tasks of real exams, and make it less of a quiz.
				({ points }) => points ** 2,
				rng
			);
			chosen.push({ ...topic, seed: randomSeed(rng) });
			open = open.filter((other) => other !== topic);
			points -= topic.points;
		}
	};

	const slugs = courseTools(course);
	const weights = candidates.map(({ tool }) => {
		const points = open.filter((topic) => topic.tool === tool).map(({ points }) => points);
		return sum(points.toSorted((a, b) => b - a).slice(0, 3));
	});
	let left = 0;
	for (const [index, { tool }] of candidates.entries()) {
		const share = (examPoints * weights[index]) / sum(weights);
		left = draw(left + share, (other) => other === tool);
	}
	// Rounded, as adding up the shares isn't exact.
	draw(Math.round(left), () => true);
	return chosen.toSorted((a, b) => slugs.indexOf(a.tool) - slugs.indexOf(b.tool));
}

/** Groups of the course with the positions of their questions. */
export const tasksOf = (course: Course, questions: readonly ExamQuestion[]) =>
	course.groups
		.map((group) => ({
			group,
			positions: questions.flatMap(({ tool }, position) =>
				group.tools.includes(tool) ? [position] : []
			)
		}))
		.filter(({ positions }) => positions.length);

export const isAnswered = (answers: ExamAnswers = {}) =>
	Object.values(answers).some((value) => value.trim() !== '');

/** Every part of the answer counts the same, in steps of half a point. */
export function grade(exercise: Exercise, answers: ExamAnswers, points: number) {
	const fields = fieldsOf(exercise);
	const right = fields.filter(
		(field) => check(field, answers[field.id] ?? '').status === 'correct'
	).length;
	return {
		correct: right === fields.length,
		earned: Math.round((2 * points * right) / fields.length) / 2
	};
}

/** Lowest share of the points for each grade. A common scale; every exam sets its own. */
const scale = [
	[95, '1.0'],
	[90, '1.3'],
	[85, '1.7'],
	[80, '2.0'],
	[75, '2.3'],
	[70, '2.7'],
	[65, '3.0'],
	[60, '3.3'],
	[55, '3.7'],
	[50, '4.0']
] as const;
export type Grade = (typeof scale)[number][1] | '5.0';

export const gradeOf = (points: number, total: number): Grade =>
	scale.find(([percent]) => points * 100 >= percent * total)?.[1] ?? '5.0';
export const hasPassed = (grade: Grade) => grade !== '5.0';

/** For the first passed exam of a day. */
export function examStars(grade: Grade): number {
	if (!hasPassed(grade)) return 0;
	return Number(grade) <= 1.3 ? 30 : Number(grade) <= 2.3 ? 20 : 10;
}

export const sum = (points: readonly number[]) => points.reduce((total, value) => total + value, 0);

/** Where the most points were lost, the worst first. */
export const losses = ({ questions, earned = [] }: Pick<ExamPaper, 'questions' | 'earned'>) =>
	questions
		.map((question, position) => ({ question, lost: question.points - (earned[position] ?? 0) }))
		.filter(({ lost }) => lost > 0)
		.toSorted((a, b) => b.lost - a.lost);

const isNumber = (value: unknown): value is number => Number.isFinite(value);

export function parsePaper(stored: unknown): ExamPaper | undefined {
	const { course, startedAt, questions, answers, earned } = (stored ?? {}) as Partial<ExamPaper>;
	const isQuestion = (value: unknown) => {
		const { tool, kind, difficulty, seed, name, points } = (value ?? {}) as Partial<ExamQuestion>;
		return (
			typeof tool === 'string' &&
			Object.hasOwn(tools, tool) &&
			typeof kind === 'string' &&
			typeof name === 'string' &&
			levels.some((level) => level === difficulty) &&
			isNumber(seed) &&
			isNumber(points)
		);
	};
	const valid =
		typeof course === 'string' &&
		isNumber(startedAt) &&
		Array.isArray(questions) &&
		questions.length > 0 &&
		questions.every(isQuestion) &&
		Array.isArray(answers) &&
		(earned === undefined || (Array.isArray(earned) && earned.every(isNumber)));
	if (!valid) return undefined;
	return {
		course,
		startedAt,
		questions,
		answers: questions.map((_, position) =>
			Object.fromEntries(
				Object.entries((answers[position] ?? {}) as object).filter(
					([, value]) => typeof value === 'string'
				)
			)
		),
		earned
	};
}

export function parseResults(stored: unknown): ExamResult[] {
	if (!Array.isArray(stored)) return [];
	return stored.filter((value): value is ExamResult => {
		const { course, day, points, total, time } = (value ?? {}) as Partial<ExamResult>;
		return typeof course === 'string' && [day, points, total, time].every(isNumber) && total! > 0;
	});
}
