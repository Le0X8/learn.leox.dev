import { TrainerState } from '#lib/trainer/state.svelte.js';
import { behavioralFinanceQuiz } from './exercises';

export const trainer = new TrainerState(behavioralFinanceQuiz);
export const summarize = () => trainer.summarize();
