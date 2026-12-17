import { expect, it } from 'vitest';
import { add } from './exercises';

it('adds like numbers', () => {
	for (let a = 0; a < 32; a++)
		for (let b = 0; b < 32; b++)
			for (const carry of [0, 1]) {
				const result = add(a, b, 5, carry);
				const sum = result.reduce((total, { sum }, index) => total + sum * 2 ** index, 0);
				expect(sum + result[4].carry * 32).toBe(a + b + carry);
			}
});

it('tells generated carries from those passed on', () => {
	// 1 generates, 2 and 0 only propagate
	expect(add(0b110, 0b011, 3).map(({ g, p, carry }) => [g, p, carry])).toEqual([
		[0, 1, 0],
		[1, 1, 1],
		[0, 1, 1]
	]);
});
