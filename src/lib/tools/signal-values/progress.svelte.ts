import { TrainerState } from '#lib/trainer/state.svelte.js';
import { signalValuesTrainer } from './exercises';

export const trainer = new TrainerState(signalValuesTrainer);
export const summarize = () => trainer.summarize();
