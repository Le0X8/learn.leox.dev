import { TrainerState } from '#lib/trainer/state.svelte.js';
import { slidingWindowTrainer } from './exercises';

export const trainer = new TrainerState(slidingWindowTrainer);
export const summarize = () => trainer.summarize();
