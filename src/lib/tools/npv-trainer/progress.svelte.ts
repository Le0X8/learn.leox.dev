import { TrainerState } from '#lib/trainer/state.svelte.js';
import { npvTrainer } from './exercises';

export const trainer = new TrainerState(npvTrainer);
export const summarize = () => trainer.summarize();
