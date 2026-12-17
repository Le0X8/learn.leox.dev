import { TrainerState } from '#lib/trainer/state.svelte.js';
import { tcpConnectionTrainer } from './exercises';

export const trainer = new TrainerState(tcpConnectionTrainer);
export const summarize = () => trainer.summarize();
