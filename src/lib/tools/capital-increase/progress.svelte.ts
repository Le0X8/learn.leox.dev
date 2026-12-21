import { TrainerState } from '#lib/trainer/state.svelte.js';
import { capitalIncreaseTrainer } from './exercises';

export const trainer = new TrainerState(capitalIncreaseTrainer);
export const summarize = () => trainer.summarize();
