import { TrainerState } from '#lib/trainer/state.svelte.js';
import { investmentDecisionsTrainer } from './exercises';

export const trainer = new TrainerState(investmentDecisionsTrainer);
export const summarize = () => trainer.summarize();
