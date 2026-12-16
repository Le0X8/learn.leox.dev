import { expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { checksum, checksumTrainer, onesComplementSum } from './exercises';

it('wraps carries around', () => {
	expect(onesComplementSum([0b1100, 0b0110], 4)).toBe(0b0011);
	expect(onesComplementSum([0b1111, 0b0001], 4)).toBe(0b0001);
	expect(checksum([0b1100, 0b0110], 4)).toBe(0b1100);
});

it.each(levels)('%s: words and checksum add up to ones', (level) => {
	for (const exercise of samples(checksumTrainer, 'compute', level)) {
		const words = exercise.givenTables![0].rows.map((row) =>
			parseInt((row[1] as string).replaceAll(' ', ''), 2)
		);
		const answer = answersOf(exercise).checksum;
		expect(onesComplementSum([...words, parseInt(answer, 2)], answer.length)).toBe(
			2 ** answer.length - 1
		);
	}
});

it('contains noticed, unnoticed and missing errors', () => {
	const explanations = samples(checksumTrainer, 'verify', 'medium').map(
		({ explanation }) => explanation.length
	);
	expect(new Set(explanations)).toEqual(new Set([2, 3]));
	const detected = samples(checksumTrainer, 'verify', 'easy').map(
		(exercise) => answersOf(exercise).detected
	);
	expect(new Set(detected)).toEqual(new Set(['yes', 'no']));
});
