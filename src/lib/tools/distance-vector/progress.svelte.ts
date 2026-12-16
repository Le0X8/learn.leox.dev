import { TrainerState } from '#lib/trainer/state.svelte.js';
import { distanceVectorTrainer } from './exercises';

export const trainer = new TrainerState(distanceVectorTrainer);
export const summarize = () => trainer.summarize();
