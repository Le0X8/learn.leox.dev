import { TrainerState } from '#lib/trainer/state.svelte.js';
import { cMemoryQuiz } from './exercises';

export const trainer = new TrainerState(cMemoryQuiz);
export const summarize = () => trainer.summarize();
