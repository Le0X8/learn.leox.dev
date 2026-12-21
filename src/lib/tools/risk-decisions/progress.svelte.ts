import { TrainerState } from '#lib/trainer/state.svelte.js';
import { riskDecisionsTrainer } from './exercises';

export const trainer = new TrainerState(riskDecisionsTrainer);
export const summarize = () => trainer.summarize();
