import { expect, it } from 'vitest';
import { burstErrors, covered, encode, failingParities, parityCount } from './exercises';

const bits = (text: string) => [...text].map(Number);

it('computes even parity', () => {
	expect(encode(bits('1101')).join('')).toBe('1010101');
	expect(encode(bits('0000')).join('')).toBe('0000000');
});

it('knows which positions a parity bit covers', () => {
	expect(covered(2, 11)).toEqual([2, 3, 6, 7, 10, 11]);
	expect(covered(8, 11)).toEqual([8, 9, 10, 11]);
});

it('locates every single-bit error', () => {
	const word = encode(bits('10110010'));
	expect(failingParities(word)).toEqual([]);
	for (let position = 1; position <= word.length; position++) {
		const received = word.map((value, at) => (at + 1 === position ? 1 - value : value));
		expect(failingParities(received).reduce((sum, parity) => sum + parity, 0)).toBe(position);
	}
});

it('needs another parity bit whenever the positions run out', () => {
	expect([1, 5, 11, 12, 26, 27, 57, 58].map(parityCount)).toEqual([2, 4, 4, 5, 5, 6, 6, 7]);
});

it('spreads a burst over the codewords', () => {
	expect(burstErrors(5, 4, 8)).toEqual([1, 1, 1, 1, 1]);
	expect(burstErrors(5, 4, 9)).toEqual([1, 1, 1, 2, 1]);
});
