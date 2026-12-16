import { TrainerState } from '#lib/trainer/state.svelte.js';
import { socketQuiz } from './exercises';

export const trainer = new TrainerState(socketQuiz);
export const summarize = () => trainer.summarize();
