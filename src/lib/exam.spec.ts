import { expect, it } from 'vitest';
import { courses, courseTools, loadSummarize, type ToolSlug } from './catalog';
import {
	examPoints,
	examStars,
	grade,
	gradeOf,
	losses,
	parsePaper,
	parseResults,
	planExam,
	sum,
	tasksOf,
	type ExamQuestion
} from './exam';
import { seededRng, type Exercise, type Field } from './trainer/exercise';
import { wholeNumber } from './trainer/formats';

// HaPra has no mock exam.
const course = courses.find(({ slug }) => slug === 'rvs')!;
const load = () =>
	Promise.all(
		courseTools(course).map(async (tool) => ({
			tool,
			topics: (await loadSummarize(tool))!().topics
		}))
	);

const question = (changes: Partial<ExamQuestion> = {}): ExamQuestion => ({
	tool: 'http-quiz',
	kind: 'versions',
	name: 'Versions',
	difficulty: 'easy',
	seed: 1,
	points: 2,
	...changes
});

it('plans full exams about every tool, without asking a topic twice', async () => {
	const tools = await load();
	for (let seed = 0; seed < 50; seed++) {
		const questions = planExam(course, tools, seededRng(seed));
		expect(sum(questions.map(({ points }) => points))).toBe(examPoints);
		const topics = questions.map(({ tool, kind, difficulty }) => `${tool} ${kind} ${difficulty}`);
		expect(new Set(topics).size).toBe(topics.length);
		const asked = new Set(questions.map(({ tool }) => tool));
		expect(asked.size).toBeGreaterThanOrEqual(tools.length - 2);
		const tasks = tasksOf(course, questions);
		expect(tasks.flatMap(({ positions }) => positions)).toEqual(questions.map((_, index) => index));
	}
});

it('gives points for every part of an answer', () => {
	const field = (id: string, answer: string): Field => ({
		id,
		label: id,
		format: wholeNumber,
		answer
	});
	const exercise: Exercise = {
		kind: 'x',
		difficulty: 'easy',
		question: '',
		explanation: [],
		fields: [field('a', '1'), field('b', '2'), field('c', '3')]
	};
	expect(grade(exercise, { a: '1', b: '2', c: '3' }, 3)).toEqual({ correct: true, earned: 3 });
	expect(grade(exercise, { a: '1', b: '9', c: '' }, 2)).toEqual({ correct: false, earned: 0.5 });
	expect(grade(exercise, {}, 3)).toEqual({ correct: false, earned: 0 });
});

it('translates points into grades and stars', () => {
	expect([95, 94.5, 50, 49.5, 0].map((points) => gradeOf(points, 100))).toEqual([
		'1.0',
		'1.3',
		'4.0',
		'5.0',
		'5.0'
	]);
	expect((['1.0', '1.7', '4.0', '5.0'] as const).map(examStars)).toEqual([30, 20, 10, 0]);
});

it('finds where the most points were lost', () => {
	const questions = [question(), question({ points: 5 }), question({ points: 1 })];
	const lost = losses({ questions, earned: [1, 1.5, 1] });
	expect(lost.map(({ lost }) => lost)).toEqual([3.5, 1]);
});

it('drops invalid papers and results', () => {
	const paper = { course: 'rvs', startedAt: 5, questions: [question()], answers: [{ a: '1' }] };
	expect(parsePaper(paper)).toEqual({ ...paper, earned: undefined });
	expect(parsePaper({ ...paper, answers: [{ a: 1 }] })?.answers).toEqual([{}]);
	expect(parsePaper({ ...paper, questions: [question({ tool: 'x' as ToolSlug })] })).toBe(
		undefined
	);
	expect(parsePaper(null)).toBe(undefined);
	const result = { course: 'rvs', day: 1, points: 2.5, total: 90, time: 5 };
	expect(parseResults([result, { ...result, total: 0 }, null])).toEqual([result]);
});
