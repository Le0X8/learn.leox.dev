import { TrainerState } from '#lib/trainer/state.svelte.js';
import { stockTrainer } from './exercises';

export const trainer = new TrainerState(stockTrainer);
export const summarize = () => trainer.summarize();
