import { expect, it } from 'vitest';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { addParity, crc, divide, failingParities, minimumDistance, polynomial } from './codes';
import { errorDetectionTrainer } from './exercises';

it('divides modulo 2', () => {
	// x^7 + x^5 + x^4 = (x^3 + x + 1)(x^4 + 1) + x + 1
	expect(crc('10110', '1011')).toBe('000');
	expect(crc('1110', '1011')).toBe('100');
	expect(divide('1110100', '1011').remainder).toBe('000');
	expect(divide('1110101', '1011').remainder).toBe('001');
});

it('writes words as polynomials', () => {
	expect(polynomial('110111')).toBe('x^5 + x^4 + x^2 + x + 1');
});

it('sends words that the generator divides', () => {
	for (const difficulty of ['easy', 'medium'] as const)
		for (const exercise of samples(errorDetectionTrainer, 'crc', difficulty)) {
			const generator = exercise.given![1].replace('G = ', '');
			expect(divide(answersOf(exercise).codeword, generator).remainder).not.toContain('1');
		}
});

it('locates a wrong bit with parity in both directions', () => {
	const block = addParity([
		[1, 0, 0],
		[1, 1, 0]
	]);
	expect(block).toEqual([
		[1, 0, 0, 1],
		[1, 1, 0, 0],
		[0, 1, 0, 1]
	]);
	expect(failingParities(block)).toEqual({ rows: [], columns: [] });
	block[1][2] = 1;
	expect(failingParities(block)).toEqual({ rows: [2], columns: [3] });
});

it('only calls errors correctable if exactly one row and one column fail', () => {
	for (const exercise of samples(errorDetectionTrainer, 'parity-check', 'hard')) {
		const { rows, columns, conclusion } = answersOf(exercise);
		expect(conclusion.startsWith('One')).toBe(rows === '1' && columns === '1');
		expect(conclusion.startsWith('No')).toBe(rows === '0' && columns === '0');
	}
});

it('finds the smallest distance', () => {
	expect(minimumDistance(['00000', '11100', '00111'])).toBe(3);
});
