import { TrainerState } from '#lib/trainer/state.svelte.js';
import { httpQuiz } from './exercises';

export const trainer = new TrainerState(httpQuiz);
export const summarize = () => trainer.summarize();
