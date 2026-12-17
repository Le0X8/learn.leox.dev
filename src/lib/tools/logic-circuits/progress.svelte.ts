import { TrainerState } from '#lib/trainer/state.svelte.js';
import { logicCircuitsTrainer } from './exercises';

export const trainer = new TrainerState(logicCircuitsTrainer);
export const summarize = () => trainer.summarize();
