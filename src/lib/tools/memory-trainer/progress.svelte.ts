import { TrainerState } from '#lib/trainer/state.svelte.js';
import { memoryTrainer } from './exercises';

export const trainer = new TrainerState(memoryTrainer);
export const summarize = () => trainer.summarize();
