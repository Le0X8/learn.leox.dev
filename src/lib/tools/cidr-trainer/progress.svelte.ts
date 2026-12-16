import { TrainerState } from '#lib/trainer/state.svelte.js';
import { cidrTrainer } from './exercises';

export const trainer = new TrainerState(cidrTrainer);
export const summarize = () => trainer.summarize();
