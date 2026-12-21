import { TrainerState } from '#lib/trainer/state.svelte.js';
import { financingFormsTrainer } from './exercises';

export const trainer = new TrainerState(financingFormsTrainer);
export const summarize = () => trainer.summarize();
