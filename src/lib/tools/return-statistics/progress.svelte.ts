import { TrainerState } from '#lib/trainer/state.svelte.js';
import { returnStatisticsTrainer } from './exercises';

export const trainer = new TrainerState(returnStatisticsTrainer);
export const summarize = () => trainer.summarize();
