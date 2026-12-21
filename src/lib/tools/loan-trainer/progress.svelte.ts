import { TrainerState } from '#lib/trainer/state.svelte.js';
import { loanTrainer } from './exercises';

export const trainer = new TrainerState(loanTrainer);
export const summarize = () => trainer.summarize();
