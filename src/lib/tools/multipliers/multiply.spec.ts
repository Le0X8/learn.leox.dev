import { expect, it } from 'vitest';
import { addShift, partialProducts } from './multiply';

it('multiplies in both ways', () => {
	for (let a = 0; a < 32; a++)
		for (let b = 0; b < 32; b++) {
			expect(partialProducts(a, b, 5).reduce((sum, part) => sum + part, 0)).toBe(a * b);
			expect(addShift(a, b, 5).at(-1)).toMatchObject({ product: a * b, multiplier: 0 });
		}
});

it('keeps the product if the lowest bit is 0', () => {
	expect(addShift(3, 0b101, 3)).toEqual([
		{ lowest: 1, product: 3, multiplicand: 6, multiplier: 2 },
		{ lowest: 0, product: 3, multiplicand: 12, multiplier: 1 },
		{ lowest: 1, product: 15, multiplicand: 24, multiplier: 0 }
	]);
});
