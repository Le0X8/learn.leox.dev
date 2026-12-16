import { TrainerState } from '#lib/trainer/state.svelte.js';
import { encryptionQuiz } from './exercises';

export const trainer = new TrainerState(encryptionQuiz);
export const summarize = () => trainer.summarize();
