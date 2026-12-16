import { TrainerState } from '#lib/trainer/state.svelte.js';
import { ipServicesQuiz } from './exercises';

export const trainer = new TrainerState(ipServicesQuiz);
export const summarize = () => trainer.summarize();
