import { TrainerState } from '#lib/trainer/state.svelte.js';
import { tcpTrainer } from './exercises';

export const trainer = new TrainerState(tcpTrainer);
export const summarize = () => trainer.summarize();
