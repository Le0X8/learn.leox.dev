import { TrainerState } from '#lib/trainer/state.svelte.js';
import { stateMachinesTrainer } from './exercises';

export const trainer = new TrainerState(stateMachinesTrainer);
export const summarize = () => trainer.summarize();
