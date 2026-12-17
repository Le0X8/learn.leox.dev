import { TrainerState } from '#lib/trainer/state.svelte.js';
import { addersTrainer } from './exercises';

export const trainer = new TrainerState(addersTrainer);
export const summarize = () => trainer.summarize();
