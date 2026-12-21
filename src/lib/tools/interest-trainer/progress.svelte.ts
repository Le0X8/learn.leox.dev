import { TrainerState } from '#lib/trainer/state.svelte.js';
import { interestTrainer } from './exercises';

export const trainer = new TrainerState(interestTrainer);
export const summarize = () => trainer.summarize();
