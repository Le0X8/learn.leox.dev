import { TrainerState } from '#lib/trainer/state.svelte.js';
import { portfolioTrainer } from './exercises';

export const trainer = new TrainerState(portfolioTrainer);
export const summarize = () => trainer.summarize();
