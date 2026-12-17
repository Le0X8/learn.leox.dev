import { TrainerState } from '#lib/trainer/state.svelte.js';
import { linkLayerQuiz } from './exercises';

export const trainer = new TrainerState(linkLayerQuiz);
export const summarize = () => trainer.summarize();
