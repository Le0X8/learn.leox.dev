import { TrainerState } from '#lib/trainer/state.svelte.js';
import { annuityTrainer } from './exercises';

export const trainer = new TrainerState(annuityTrainer);
export const summarize = () => trainer.summarize();
