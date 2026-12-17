import { TrainerState } from '#lib/trainer/state.svelte.js';
import { internetRoutingQuiz } from './exercises';

export const trainer = new TrainerState(internetRoutingQuiz);
export const summarize = () => trainer.summarize();
