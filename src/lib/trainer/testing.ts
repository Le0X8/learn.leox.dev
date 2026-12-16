import {
	fieldsOf,
	generate,
	type Difficulty,
	type Exercise,
	type TrainerDefinition
} from './exercise';

/** Deterministic PRNG (mulberry32), so failures are reproducible. */
function seeded(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

export function samples<Kind extends string, Visual>(
	definition: TrainerDefinition<Kind, Visual>,
	kind: Kind,
	difficulty: Difficulty
): Exercise<Kind, Visual>[] {
	const rng = seeded(1);
	return Array.from({ length: 300 }, () => generate(definition, kind, difficulty, rng));
}

export function answersOf(exercise: Exercise): Record<string, string> {
	return Object.fromEntries(fieldsOf(exercise).map((field) => [field.id, field.answer]));
}
