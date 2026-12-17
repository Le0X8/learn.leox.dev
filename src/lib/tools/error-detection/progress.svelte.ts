import { TrainerState } from '#lib/trainer/state.svelte.js';
import { errorDetectionTrainer } from './exercises';

export const trainer = new TrainerState(errorDetectionTrainer);
export const summarize = () => trainer.summarize();
