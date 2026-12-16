import { TrainerState } from '#lib/trainer/state.svelte.js';
import { hammingTrainer } from './exercises';

export const trainer = new TrainerState(hammingTrainer);
export const summarize = () => trainer.summarize();
