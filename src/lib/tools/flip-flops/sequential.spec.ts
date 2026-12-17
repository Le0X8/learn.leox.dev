import { expect, it } from 'vitest';
import { jkFlipFlop, outputOf, srLatch } from './sequential';

it('follows the truth tables', () => {
	expect(srLatch(1, 0, 0)).toEqual({ q: 1, inverse: 0 });
	expect(srLatch(1, 0, 1)).toEqual({ q: 0, inverse: 1 });
	expect(srLatch(1, 1, 1)).toEqual({ q: 0, inverse: 0 });
	expect([
		jkFlipFlop(0, 1, 1),
		jkFlipFlop(1, 1, 1),
		jkFlipFlop(1, 0, 0),
		jkFlipFlop(1, 0, 1)
	]).toEqual([1, 0, 1, 0]);
});

it('tells levels from edges', () => {
	const clock = '001100110';
	const data = '101000011';
	expect(outputOf('latch', clock, data, 1)).toBe('111000011');
	expect(outputOf('rising', clock, data, 0)).toBe('001111000');
	expect(outputOf('falling', clock, data, 1)).toBe('111100001');
});
