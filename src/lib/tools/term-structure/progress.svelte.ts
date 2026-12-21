import { TrainerState } from '#lib/trainer/state.svelte.js';
import { termStructureTrainer } from './exercises';

export const trainer = new TrainerState(termStructureTrainer);
export const summarize = () => trainer.summarize();
