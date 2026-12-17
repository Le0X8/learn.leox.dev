/** Building blocks for exercise tools: what an exercise is, and how answers are checked. */

import { randomSet, type QuestionSet } from '#lib/mastery.js';

export const levels = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof levels)[number];

/** How an answer is entered and compared. */
export interface AnswerFormat {
	/** `custom` fields are drawn by the tool itself, see `Trainer.svelte`. */
	control: 'text' | 'choice' | 'multiple' | 'custom';
	/** For `choice` and `multiple`: the possible answers, in display order. */
	options?: readonly string[];
	/** Shown when the input isn't well-formed. */
	help: string;
	/** Characters that fit into table cells. Set per format, so it doesn't reveal the answer's length. */
	width?: number;
	/** Brings up the number pad on phones. Leave out if anything but digits is valid. */
	inputMode?: 'numeric';
	/** Canonical form of an answer, or null if it isn't well-formed. */
	normalize: (input: string) => string | null;
}

export interface Field {
	id: string;
	label: string;
	/** German term, as used in lectures. */
	german?: string;
	format: AnswerFormat;
	/** In canonical form. */
	answer: string;
	/** Feedback for a typical wrong answer, given in canonical form. */
	diagnose?: (wrong: string) => string | undefined;
}

/** What a tool gets to draw a field whose format has `control: 'custom'`. */
export interface CustomField {
	field: Field;
	value: string;
	setValue: (value: string) => void;
	/** Show the correct answer, accept no more input. */
	done: boolean;
}

/** Cells are fixed text or a field to fill in. */
export interface ExerciseTable {
	caption?: string;
	head: string[];
	rows: (string | Field)[][];
}

/** `Visual` is whatever the tool's `visual` snippet draws as figure, hint and solution. */
export interface Exercise<Kind extends string = string, Visual = unknown> {
	kind: Kind;
	difficulty: Difficulty;
	/** Which one of a fixed list of questions this is. Missing for exercises with random values. */
	questionIndex?: number;
	/** Brings back the same exercise, see `replay`. */
	seed?: number;
	question: string;
	/** Values the question refers to, shown large. */
	given?: string[];
	/** Source code the question refers to. */
	code?: string;
	/** Drawing the question refers to. */
	figure?: Visual;
	/** Read-only tables the question refers to. */
	givenTables?: ExerciseTable[];
	/** Tables containing fields. */
	tables?: ExerciseTable[];
	/** Fields outside of tables. */
	fields?: Field[];
	hint?: Visual;
	solution?: Visual;
	explanation: string[];
}

export function fieldsOf(exercise: Pick<Exercise, 'tables' | 'fields'>): Field[] {
	const cells = (exercise.tables ?? []).flatMap((table) => table.rows.flat());
	return [...cells.filter((cell) => typeof cell !== 'string'), ...(exercise.fields ?? [])];
}

export type Verdict =
	| { status: 'correct' }
	| { status: 'wrong'; note?: string }
	/** Not parseable, so it shouldn't count as an attempt. */
	| { status: 'malformed'; note: string };

export function check(field: Field, input: string): Verdict {
	const value = field.format.normalize(input);
	if (value === null) return { status: 'malformed', note: field.format.help };
	if (value === field.answer) return { status: 'correct' };
	return { status: 'wrong', note: field.diagnose?.(value) };
}

/** Returns a float in [0, 1), like Math.random. */
export type Rng = () => number;

/** Deterministic PRNG (mulberry32): the same seed always gives the same exercise. */
export function seededRng(seed: number): Rng {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

export const randomSeed = (rng: Rng = Math.random) => Math.floor(rng() * 2 ** 32);

export const int = (rng: Rng, min: number, max: number) =>
	min + Math.floor(rng() * (max - min + 1));

export const pick = <T>(rng: Rng, items: readonly T[]): T => items[int(rng, 0, items.length - 1)];

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
	return items
		.map((item) => ({ item, order: rng() }))
		.sort((a, b) => a.order - b.order)
		.map(({ item }) => item);
}

export interface TrainerDefinition<Kind extends string = string, Visual = unknown> {
	/** Tool slug; also the prefix of the storage keys. */
	slug: string;
	/** Display names of the exercise kinds, in display order. */
	kinds: Record<Kind, string>;
	/**
	 * Kinds that didn't exist yet when settings only stored the enabled ones, so they start out
	 * enabled for existing users. Newer settings also store which kinds were known.
	 */
	kindsAddedLater?: Kind[];
	/** What each difficulty changes. */
	difficulties: Record<Difficulty, string>;
	/** Seconds a correct answer may take on easy before it counts as slow; includes typing. */
	targetSeconds: Record<Kind, number>;
	generators: Record<Kind, Generator<Kind, Visual>>;
}

export interface Generator<Kind extends string = string, Visual = unknown> {
	(
		rng: Rng,
		difficulty: Difficulty,
		/** For fixed questions: which one to ask. Any if it is missing. */
		questionIndex?: number
	): Omit<Exercise<Kind, Visual>, 'kind' | 'difficulty'>;
	/** Number of questions, if there is a fixed list of them. */
	questions?: Record<Difficulty, number>;
}

/** The questions that have to be known to master a topic. */
export function setOf<Kind extends string, Visual>(
	{ generators }: Pick<TrainerDefinition<Kind, Visual>, 'generators'>,
	kind: Kind,
	difficulty: Difficulty
): QuestionSet {
	const questions = generators[kind].questions?.[difficulty];
	return questions ? { questions, size: questions } : randomSet;
}

export function generate<Kind extends string, Visual>(
	definition: TrainerDefinition<Kind, Visual>,
	kind: Kind,
	difficulty: Difficulty,
	rng: Rng = Math.random,
	questionIndex?: number
): Exercise<Kind, Visual> {
	return { kind, difficulty, ...definition.generators[kind](rng, difficulty, questionIndex) };
}

/** Everything it takes to ask the same exercise again, small enough to be saved. */
export interface ExerciseRef<Kind extends string = string> {
	kind: Kind;
	difficulty: Difficulty;
	seed: number;
	/** Any of the fixed questions if it is missing; the seed decides. */
	questionIndex?: number;
}

/** The exercise as it was, unless its generator was changed since then. */
export function replay<Kind extends string, Visual>(
	definition: TrainerDefinition<Kind, Visual>,
	{ kind, difficulty, seed, questionIndex }: ExerciseRef<Kind>
): Exercise<Kind, Visual> {
	const known =
		questionIndex !== undefined &&
		questionIndex < (definition.generators[kind].questions?.[difficulty] ?? 0);
	const index = known ? questionIndex : undefined;
	return { ...generate(definition, kind, difficulty, seededRng(seed), index), seed };
}

const targetFactor: Record<Difficulty, number> = { easy: 1, medium: 1.5, hard: 2 };

/** Milliseconds. Correct answers that take longer count as slow. */
export function targetTime<Kind extends string>(
	definition: Pick<TrainerDefinition<Kind>, 'targetSeconds'>,
	{ kind, difficulty }: { kind: Kind; difficulty: Difficulty }
): number {
	return definition.targetSeconds[kind] * targetFactor[difficulty] * 1000;
}
