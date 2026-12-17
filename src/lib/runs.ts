/**
 * Daily runs: 30 questions from all tools of today's courses, in one go. Pure functions, see
 * `runs.svelte.ts` for the saved results and `run-session.svelte.ts` for a run in progress.
 */
import type { ToolSlug } from './catalog';
import type { Tier } from './mastery';
import type { DayPlan } from './planner';
import { pickArea } from './practice';
import type { QuestTool } from './quests';
import { levels, shuffle, type Difficulty, type Rng } from './trainer/exercise';

export const runLength = 30;
/** Of these, so many are about mastered topics, to keep them fresh. */
const masteredQuestions = runLength * 0.1;
/** Correct answers of a sharp run. */
export const sharpAnswers = 27;

interface RunDefinition {
	title: string;
	german: string;
	description: string;
	/** Share of each difficulty, as far as there are topics for it. */
	mix: Record<Difficulty, number>;
	/** Of the usual target time. */
	timeFactor: number;
	hints: boolean;
	/** Multiplies the stars. */
	reward: number;
}

export const runTypes = {
	daily: {
		title: 'Daily run',
		german: 'Tageslauf',
		description: 'A mix of everything, on all difficulties.',
		mix: { easy: 1, medium: 1, hard: 1 },
		timeFactor: 1,
		hints: true,
		reward: 1
	},
	cold: {
		title: 'Cold boot',
		german: 'Kaltstart',
		description: 'Gets you going: mostly easy and medium, with time to spare.',
		mix: { easy: 5, medium: 4, hard: 1 },
		timeFactor: 1.25,
		hints: true,
		reward: 1
	},
	load: {
		title: 'Load test',
		german: 'Lasttest',
		description: 'Mostly medium, in the usual target time, and without hints.',
		mix: { easy: 2, medium: 5, hard: 3 },
		timeFactor: 1,
		hints: false,
		reward: 1
	},
	stress: {
		title: 'Stress test',
		german: 'Belastungstest',
		description: 'Mostly hard, without hints, in 80% of the usual time. Earns double stars.',
		mix: { easy: 1, medium: 3, hard: 6 },
		timeFactor: 0.8,
		hints: false,
		reward: 2
	}
} as const satisfies Record<string, RunDefinition>;
export type RunType = keyof typeof runTypes;

/** In the order in which they have to be done. */
export const intensiveRuns = ['cold', 'load', 'stress'] as const;

/** In the order in which they have to be done. Three while training for an exam, but not on its day. */
export const runsOn = ({ intensive, exams }: Pick<DayPlan, 'intensive' | 'exams'>) =>
	intensive && !exams.length ? intensiveRuns : (['daily'] as const);

export interface RunQuestion {
	tool: ToolSlug;
	kind: string;
	/** Display name of the kind. */
	name: string;
	difficulty: Difficulty;
	/** Milliseconds, for this type of run. */
	target: number;
}

const weights: Record<Tier, number> = { progress: 3, solid: 2, new: 1, mastered: 1 };
const weakWeight = 6;

/** The questions of a run: 90% about topics that aren't mastered, as far as there are enough. */
export function planRun(
	tools: readonly Pick<QuestTool, 'tool' | 'topics'>[],
	type: RunType,
	rng: Rng = Math.random
): RunQuestion[] {
	const { mix, timeFactor } = runTypes[type];
	const topics = tools.flatMap(({ tool, topics }) =>
		topics.map(({ kind, name, difficulty, target, tier, weak }) => ({
			question: { tool, kind, name, difficulty, target: target * timeFactor },
			mastered: tier === 'mastered',
			weight: weak ? weakWeight : weights[tier]
		}))
	);
	if (!topics.length) return [];

	/** No topic comes up twice before all of them did. */
	const draw = (all: typeof topics, count: number) => {
		const questions: RunQuestion[] = [];
		let left = all;
		while (questions.length < count) {
			if (!left.length) left = all;
			const available = levels.filter((level) =>
				left.some(({ question }) => question.difficulty === level)
			);
			const level = pickArea(available, (level) => mix[level], rng);
			const topic = pickArea(
				left.filter(({ question }) => question.difficulty === level),
				({ weight }) => weight,
				rng
			);
			questions.push(topic.question);
			left = left.filter((other) => other !== topic);
		}
		return questions;
	};
	const mastered = topics.filter((topic) => topic.mastered);
	const open = topics.filter((topic) => !topic.mastered);
	const repeated = !open.length ? runLength : mastered.length ? masteredQuestions : 0;
	return shuffle(rng, [...draw(mastered, repeated), ...draw(open, runLength - repeated)]);
}

export interface RunResult {
	/** As in `planner.ts`. */
	day: number;
	type: RunType;
	correct: number;
	/** Milliseconds it took to answer, without reading the solutions. */
	time: number;
	target: number;
}

export const isSharp = ({ correct }: RunResult) => correct >= sharpAnswers;
export const isFlawless = ({ correct }: RunResult) => correct === runLength;
/** Doubles the stars of all quests of the day. */
export const isOverclocked = (result: RunResult) =>
	isFlawless(result) && result.time <= result.target;

export function runStars(result: RunResult): number {
	const stars = isOverclocked(result) ? 15 : isFlawless(result) ? 10 : isSharp(result) ? 5 : 3;
	return stars * runTypes[result.type].reward;
}

/** Days with all three runs of an exam training. */
export function fullDays(results: readonly RunResult[]): number {
	const days = [...new Set(results.map(({ day }) => day))];
	return days.filter((day) =>
		intensiveRuns.every((type) => results.some((run) => run.day === day && run.type === type))
	).length;
}

/** Looking something up is fine, a break isn't. Both in milliseconds. */
export const awayLimit = 60_000;
const idleLimit = 5 * 60_000;

/** Whether the run was not done in one go. */
export const isInterrupted = ({
	away,
	idle,
	target
}: {
	/** Total time on other tabs or with the screen off. */
	away: number;
	/** Since the last input. Long exercises are often solved on paper. */
	idle: number;
	/** Of the current question. */
	target: number;
}) => away > awayLimit || idle > Math.max(idleLimit, 2 * target);

export function parseRuns(stored: unknown): RunResult[] {
	if (!Array.isArray(stored)) return [];
	const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
	return stored.filter((value): value is RunResult => {
		const { day, type, correct, time, target } = (value ?? {}) as Partial<RunResult>;
		return (
			typeof type === 'string' &&
			Object.hasOwn(runTypes, type) &&
			[day, correct, time, target].every(isCount) &&
			correct! <= runLength
		);
	});
}
