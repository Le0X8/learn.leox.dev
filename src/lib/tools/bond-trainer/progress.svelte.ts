import { TrainerState } from '#lib/trainer/state.svelte.js';
import { bondTrainer } from './exercises';

export const trainer = new TrainerState(bondTrainer);
export const summarize = () => trainer.summarize();
