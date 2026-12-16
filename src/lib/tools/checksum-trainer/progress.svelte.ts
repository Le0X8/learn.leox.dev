import { TrainerState } from '#lib/trainer/state.svelte.js';
import { checksumTrainer } from './exercises';

export const trainer = new TrainerState(checksumTrainer);
export const summarize = () => trainer.summarize();
