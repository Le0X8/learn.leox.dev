import { describe, expect, it } from 'vitest';
import type { Tier } from './mastery';
import type { TopicSummary } from './quests';
import {
	fullDays,
	isInterrupted,
	isOverclocked,
	parseRuns,
	planRun,
	runLength,
	runsOn,
	runStars,
	type RunResult
} from './runs';
import { levels } from './trainer/exercise';

const topics = (prefix: string, count: number, tier: Tier, weak = false): TopicSummary[] =>
	Array.from({ length: count }, (_, index) => ({
		kind: `${prefix}${index}`,
		name: prefix,
		difficulty: levels[index % 3],
		tier,
		tried: tier !== 'new',
		weak,
		practicedToday: false,
		flawlessToday: false,
		flawlessDays: 0,
		missing: 0,
		target: 60_000
	}));
const tool = (...all: TopicSummary[][]) => [{ tool: 'tcp-trainer' as const, topics: all.flat() }];
const result = (changes: Partial<RunResult> = {}): RunResult => ({
	day: 1,
	type: 'daily',
	correct: 20,
	time: 100,
	target: 100,
	...changes
});

describe('planning', () => {
	const about = (questions: ReturnType<typeof planRun>, name: string) =>
		questions.filter((question) => question.name === name).length;

	it('asks 10% about mastered topics, and every topic at most once if there are enough', () => {
		for (let i = 0; i < 50; i++) {
			const plan = planRun(tool(topics('gem', 60, 'mastered'), topics('open', 90, 'new')), 'daily');
			expect(plan).toHaveLength(runLength);
			expect(about(plan, 'gem')).toBe(3);
			expect(new Set(plan.map(({ kind }) => kind)).size).toBe(runLength);
		}
	});

	it('fills up if one of the two is missing', () => {
		expect(about(planRun(tool(topics('open', 4, 'new')), 'daily'), 'open')).toBe(runLength);
		expect(about(planRun(tool(topics('gem', 4, 'mastered')), 'daily'), 'gem')).toBe(runLength);
		expect(planRun([], 'daily')).toEqual([]);
	});

	it('gets harder, with less time', () => {
		const tools = tool(topics('open', 300, 'progress'));
		const average = (type: 'cold' | 'load' | 'stress') => {
			const questions = Array.from({ length: 50 }).flatMap(() => planRun(tools, type));
			const sum = questions.reduce((sum, { difficulty }) => sum + levels.indexOf(difficulty), 0);
			return { level: sum / questions.length, target: questions[0].target };
		};
		const [cold, load, stress] = [average('cold'), average('load'), average('stress')];
		expect(cold.level).toBeLessThan(load.level);
		expect(load.level).toBeLessThan(stress.level);
		expect([cold.target, load.target, stress.target]).toEqual([75_000, 60_000, 48_000]);
	});

	it('prefers failing topics', () => {
		const tools = tool(topics('weak', 60, 'progress', true), topics('new', 60, 'new'));
		const plans = Array.from({ length: 50 }).flatMap(() => planRun(tools, 'daily'));
		expect(about(plans, 'weak')).toBeGreaterThan(2 * about(plans, 'new'));
	});
});

it('has three runs while training for an exam, but not on its day', () => {
	expect(runsOn({ intensive: false, exams: [] })).toEqual(['daily']);
	expect(runsOn({ intensive: true, exams: [] })).toEqual(['cold', 'load', 'stress']);
	expect(runsOn({ intensive: true, exams: ['rvs'] })).toEqual(['daily']);
});

it('rewards correct answers, and perfect runs within the target time the most', () => {
	const stars = (changes: Partial<RunResult>) => runStars(result(changes));
	expect(stars({ correct: 0 })).toBe(3);
	expect(stars({ correct: 27 })).toBe(5);
	expect(stars({ correct: 30, time: 101 })).toBe(10);
	expect(stars({ correct: 30 })).toBe(15);
	expect(stars({ correct: 30, type: 'stress' })).toBe(30);
	expect(isOverclocked(result({ correct: 29 }))).toBe(false);
});

it('counts days with all three runs', () => {
	const runs = (day: number, ...types: RunResult['type'][]) =>
		types.map((type) => result({ day, type }));
	const all = [
		...runs(1, 'cold', 'load', 'stress'),
		...runs(2, 'cold', 'load'),
		...runs(3, 'daily', 'stress')
	];
	expect(fullDays(all)).toBe(1);
});

it('allows short interruptions, and long exercises', () => {
	const now = { away: 0, idle: 0, target: 60_000 };
	expect(isInterrupted({ ...now, away: 60_000, idle: 300_000 })).toBe(false);
	expect(isInterrupted({ ...now, away: 60_001 })).toBe(true);
	expect(isInterrupted({ ...now, idle: 300_001 })).toBe(true);
	expect(isInterrupted({ ...now, idle: 300_001, target: 200_000 })).toBe(false);
});

it('drops invalid results', () => {
	const valid = result();
	expect(
		parseRuns([valid, null, 5, { ...valid, type: 'x' }, { ...valid, correct: 31 }, { day: 1 }])
	).toEqual([valid]);
	expect(parseRuns('x')).toEqual([]);
});
