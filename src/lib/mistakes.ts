/**
 * Review of mistakes: the exact questions that were answered wrong come back after a day, then after
 * three and seven more. Pure functions, see `mistakes.svelte.ts` for the saved list.
 */
import { tools, type ToolSlug } from './catalog';
import { levels, type ExerciseRef } from './trainer/exercise';

/** Days until a question is asked again, by the number of correct answers since the mistake. */
export const reviewIntervals = [1, 3, 7] as const;

/** Exercises with random values never run out, so only the last mistakes of a topic are kept. */
export const randomPerTopic = 3;

export interface Mistake extends ExerciseRef {
	tool: ToolSlug;
	/** Display name of the kind. */
	name: string;
	/** Text of the question, for the list. */
	question: string;
	/** Correct reviews since the last mistake. */
	step: number;
	/** Day of the next review, as in `planner.ts`. */
	due: number;
}

type Identity = Pick<Mistake, 'tool' | 'kind' | 'difficulty' | 'seed' | 'questionIndex'>;

const sameTopic = (a: Identity, b: Identity) =>
	a.tool === b.tool && a.kind === b.kind && a.difficulty === b.difficulty;

/** Fixed questions are the same even if their options were in a different order. */
const isSame = (a: Identity, b: Identity) =>
	sameTopic(a, b) &&
	(a.questionIndex === undefined ? a.seed === b.seed : a.questionIndex === b.questionIndex);

/** Adds a wrong answer. A question that is already in the list starts over. */
export function addMistake(
	list: readonly Mistake[],
	mistake: Omit<Mistake, 'step' | 'due'>,
	today: number
): Mistake[] {
	const others = list.filter((other) => !isSame(other, mistake));
	const random = others.filter(
		(other) => other.questionIndex === undefined && sameTopic(other, mistake)
	);
	const dropped =
		mistake.questionIndex === undefined
			? random.slice(0, Math.max(0, random.length - randomPerTopic + 1))
			: [];
	return [
		...others.filter((other) => !dropped.includes(other)),
		{ ...mistake, step: 0, due: today + reviewIntervals[0] }
	];
}

/** Call this after a correct review. After the last one, the question leaves the list. */
export function passReview(list: readonly Mistake[], mistake: Identity, today: number): Mistake[] {
	return list.flatMap((other) => {
		if (!isSame(other, mistake)) return [other];
		const step = other.step + 1;
		return step < reviewIntervals.length
			? [{ ...other, step, due: today + reviewIntervals[step] }]
			: [];
	});
}

/** What to review today, the longest overdue first. */
export const dueOn = (list: readonly Mistake[], today: number) =>
	list.filter(({ due }) => due <= today).toSorted((a, b) => a.due - b.due);

export function parseMistakes(stored: unknown): Mistake[] {
	if (!Array.isArray(stored)) return [];
	const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
	return stored.filter((value): value is Mistake => {
		const { tool, kind, difficulty, seed, questionIndex, name, question, step, due } = (value ??
			{}) as Partial<Mistake>;
		return (
			typeof tool === 'string' &&
			Object.hasOwn(tools, tool) &&
			[kind, name, question].every((text) => typeof text === 'string') &&
			levels.some((level) => level === difficulty) &&
			[seed, step, due].every(isCount) &&
			step! < reviewIntervals.length &&
			(questionIndex === undefined || isCount(questionIndex))
		);
	});
}
