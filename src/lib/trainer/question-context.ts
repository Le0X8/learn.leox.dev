import { getContext, setContext } from 'svelte';
import type { Difficulty, ExerciseRef } from './exercise';

/**
 * A single question outside of the tool's own page, such as in a run, a review or an exam. Tools don't
 * need to know about it: `Trainer.svelte` then only shows that question.
 */
export interface QuestionContext {
	kind: string;
	difficulty: Difficulty;
	/** Ask exactly this exercise. Otherwise, the one that helps the most. */
	exercise?: Pick<ExerciseRef, 'seed' | 'questionIndex'>;
	/** Milliseconds. Without it, the time doesn't matter and isn't recorded. */
	target?: number;
	hints: boolean;
	/** Label of the button after the answer. */
	nextLabel: string;
	/** After the answer was recorded. Never called in exams. */
	onanswer?: (correct: boolean, time: number) => void;
	onnext: () => void;
	exam?: ExamMode;
}

/** In exams, nothing is checked or recorded before they are handed in. */
export interface ExamMode {
	/** By field. */
	answers: Readonly<Record<string, string>>;
	/** Shows the solution, and accepts no more input. */
	handedIn: boolean;
	onchange: (answers: Record<string, string>) => void;
}

const key = Symbol('question');

export const setQuestion = (question: QuestionContext) => setContext(key, question);
export const getQuestion = () => getContext<QuestionContext | undefined>(key);
