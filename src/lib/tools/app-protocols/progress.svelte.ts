import { TrainerState } from '#lib/trainer/state.svelte.js';
import { appProtocolsQuiz } from './exercises';

export const trainer = new TrainerState(appProtocolsQuiz);
export const summarize = () => trainer.summarize();
