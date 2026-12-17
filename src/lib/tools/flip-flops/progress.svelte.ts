import { TrainerState } from '#lib/trainer/state.svelte.js';
import { flipFlopsTrainer } from './exercises';

export const trainer = new TrainerState(flipFlopsTrainer);
export const summarize = () => trainer.summarize();
