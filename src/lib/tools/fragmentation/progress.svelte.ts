import { TrainerState } from '#lib/trainer/state.svelte.js';
import { fragmentationTrainer } from './exercises';

export const trainer = new TrainerState(fragmentationTrainer);
export const summarize = () => trainer.summarize();
