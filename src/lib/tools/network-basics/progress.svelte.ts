import { TrainerState } from '#lib/trainer/state.svelte.js';
import { networkBasics } from './exercises';

export const trainer = new TrainerState(networkBasics);
export const summarize = () => trainer.summarize();
