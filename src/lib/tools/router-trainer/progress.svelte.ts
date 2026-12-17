import { TrainerState } from '#lib/trainer/state.svelte.js';
import { routerTrainer } from './exercises';

export const trainer = new TrainerState(routerTrainer);
export const summarize = () => trainer.summarize();
