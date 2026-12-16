import { TrainerState } from '#lib/trainer/state.svelte.js';
import { portTrainer } from './exercises';

export const trainer = new TrainerState(portTrainer);
export const summarize = () => trainer.summarize();
