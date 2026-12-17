import { TrainerState } from '#lib/trainer/state.svelte.js';
import { networkServicesQuiz } from './exercises';

export const trainer = new TrainerState(networkServicesQuiz);
export const summarize = () => trainer.summarize();
