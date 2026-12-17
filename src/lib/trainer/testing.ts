import {
	fieldsOf,
	generate,
	seededRng,
	type Difficulty,
	type Exercise,
	type TrainerDefinition
} from './exercise';

export function samples<Kind extends string, Visual>(
	definition: TrainerDefinition<Kind, Visual>,
	kind: Kind,
	difficulty: Difficulty
): Exercise<Kind, Visual>[] {
	const rng = seededRng(1);
	return Array.from({ length: 300 }, () => generate(definition, kind, difficulty, rng));
}

export function answersOf(exercise: Exercise): Record<string, string> {
	return Object.fromEntries(fieldsOf(exercise).map((field) => [field.id, field.answer]));
}
