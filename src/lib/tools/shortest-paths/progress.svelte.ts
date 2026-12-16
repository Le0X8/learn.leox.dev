import { TrainerState } from '#lib/trainer/state.svelte.js';
import { shortestPathTrainer } from './exercises';

export const trainer = new TrainerState(shortestPathTrainer);
export const summarize = () => trainer.summarize();
