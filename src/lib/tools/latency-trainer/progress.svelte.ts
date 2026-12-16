import { TrainerState } from '#lib/trainer/state.svelte.js';
import { latencyTrainer } from './exercises';

export const trainer = new TrainerState(latencyTrainer);
export const summarize = () => trainer.summarize();
