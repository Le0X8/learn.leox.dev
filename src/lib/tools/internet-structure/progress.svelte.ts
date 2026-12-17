import { TrainerState } from '#lib/trainer/state.svelte.js';
import { internetStructureQuiz } from './exercises';

export const trainer = new TrainerState(internetStructureQuiz);
export const summarize = () => trainer.summarize();
