import { TrainerState } from '#lib/trainer/state.svelte.js';
import { multipliersTrainer } from './exercises';

export const trainer = new TrainerState(multipliersTrainer);
export const summarize = () => trainer.summarize();
