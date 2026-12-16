import { TrainerState } from '#lib/trainer/state.svelte.js';
import { congestionTrainer } from './exercises';

export const trainer = new TrainerState(congestionTrainer);
export const summarize = () => trainer.summarize();
