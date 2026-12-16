import { TrainerState } from '#lib/trainer/state.svelte.js';
import { reliableTransferQuiz } from './exercises';

export const trainer = new TrainerState(reliableTransferQuiz);
export const summarize = () => trainer.summarize();
