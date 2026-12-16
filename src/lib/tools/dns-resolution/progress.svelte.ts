import { TrainerState } from '#lib/trainer/state.svelte.js';
import { dnsTrainer } from './exercises';

export const trainer = new TrainerState(dnsTrainer);
export const summarize = () => trainer.summarize();
