import type { Snippet } from 'svelte';
import type { CustomField } from './exercise';
import type { TrainerState } from './state.svelte';

/** What a tool passes to `Trainer.svelte`. */
export interface TrainerProps<Kind extends string, Visual> {
	trainer: TrainerState<Kind, Visual>;
	trackTime: boolean;
	/** Collapsible cheat sheet below the exercise. */
	reference?: { title: string; content: Snippet };
	hintLabel?: string;
	/** Draws an exercise's `figure`, `hint` and `solution`. */
	visual?: Snippet<[Visual]>;
	customField?: Snippet<[CustomField]>;
}
