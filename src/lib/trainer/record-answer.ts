import type { ToolSlug } from '#lib/catalog/index.js';
import { finishExercise, type Reward } from '#lib/daily.svelte.js';
import { mistakes } from '#lib/mistakes.svelte.js';
import { targetTime, type Exercise } from './exercise';
import type { TrainerState } from './state.svelte';

/** Saves the answer to an exercise everywhere. Returns what it achieved. */
export function recordAnswer<Kind extends string, Visual>(
	trainer: TrainerState<Kind, Visual>,
	exercise: Exercise<Kind, Visual>,
	correct: boolean,
	/** Milliseconds */
	time: number,
	/** The time matters. Otherwise it isn't saved, as there may have been pauses. */
	timed: boolean,
	/** Runs may have another one. */
	target = targetTime(trainer.definition, exercise)
): Reward[] {
	const { definition } = trainer;
	const { kind, difficulty } = exercise;
	const before = trainer.topic(kind, difficulty);
	trainer.record(exercise, correct, timed ? time : undefined);
	const { seed, questionIndex, question } = exercise;
	if (!correct && seed !== undefined)
		mistakes.add({
			tool: definition.slug as ToolSlug,
			kind,
			difficulty,
			seed,
			questionIndex,
			name: definition.kinds[kind],
			question
		});
	return finishExercise(
		{
			tool: definition.slug as ToolSlug,
			kind,
			difficulty,
			correct,
			quick: correct && timed && time <= target,
			speed: time / targetTime(definition, exercise)
		},
		definition.kinds[kind],
		before,
		trainer.topic(kind, difficulty)
	);
}
