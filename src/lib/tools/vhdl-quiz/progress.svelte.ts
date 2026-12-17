import { TrainerState } from '#lib/trainer/state.svelte.js';
import { vhdlQuiz } from './exercises';

export const trainer = new TrainerState(vhdlQuiz);
export const summarize = () => trainer.summarize();
