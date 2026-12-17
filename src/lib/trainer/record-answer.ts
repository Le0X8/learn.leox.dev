import type { ToolSlug } from '#lib/catalog/index.js';
import { finishExercise, type Reward } from '#lib/daily.svelte.js';
import { targetTime, type Exercise } from './exercise';
import type { TrainerState } from './state.svelte';

/** Saves the answer to an exercise everywhere. Returns what it achieved. */
export function recordAnswer<Kind extends string, Visual>(
	trainer: TrainerState<Kind, Visual>,
	exercise: Exercise<Kind, Visual>,
	correct: boolean,
	/** Milliseconds */
	time: number,
	/** The user wants to see times of this tool. */
	trackTime: boolean,
	/** Runs always have a target time, others only if times are tracked. */
	target = trackTime ? targetTime(trainer.definition, exercise) : undefined
): Reward[] {
	const { definition } = trainer;
	const { kind, difficulty } = exercise;
	const before = trainer.topic(kind, difficulty);
	trainer.record(exercise, correct, trackTime ? time : undefined);
	return finishExercise(
		{
			tool: definition.slug as ToolSlug,
			kind,
			difficulty,
			correct,
			quick: correct && target !== undefined && time <= target,
			speed: time / targetTime(definition, exercise)
		},
		definition.kinds[kind],
		before,
		trainer.topic(kind, difficulty)
	);
}
