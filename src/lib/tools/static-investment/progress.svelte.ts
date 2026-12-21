import { TrainerState } from '#lib/trainer/state.svelte.js';
import { staticInvestmentTrainer } from './exercises';

export const trainer = new TrainerState(staticInvestmentTrainer);
export const summarize = () => trainer.summarize();
