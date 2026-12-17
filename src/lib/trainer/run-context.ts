import { getContext, setContext } from 'svelte';
import type { Difficulty } from './exercise';

/** One question of a run. Tools don't need to know about it: `Trainer.svelte` then only shows that question. */
export interface RunContext {
	kind: string;
	difficulty: Difficulty;
	/** Milliseconds */
	target: number;
	hints: boolean;
	/** Label of the button after the answer. */
	nextLabel: string;
	onanswer: (correct: boolean, time: number) => void;
	onnext: () => void;
}

const key = Symbol('run');

export const setRun = (run: RunContext) => setContext(key, run);
export const getRun = () => getContext<RunContext | undefined>(key);
