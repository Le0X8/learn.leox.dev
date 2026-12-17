import { expect, it } from 'vitest';
import { and, delayed, or, resolve } from './std-logic';

it('resolves several drivers', () => {
	expect(resolve(['H', 'Z'])).toBe('H');
	expect(resolve(['H', '0'])).toBe('0');
	expect(resolve(['L', 'H'])).toBe('W');
	expect(resolve(['W', '1'])).toBe('1');
	expect(resolve(['1', 'L', '0'])).toBe('X');
	expect(resolve(['Z', 'U'])).toBe('U');
	expect(resolve(['-', 'Z'])).toBe('X');
});

it('applies operators like IEEE 1164', () => {
	expect([and('L', 'X'), and('H', '1'), and('Z', '1'), and('U', 'X')]).toEqual([
		'0',
		'1',
		'X',
		'U'
	]);
	expect([or('H', 'U'), or('L', '0'), or('W', '0'), or('U', 'X')]).toEqual(['1', '0', 'X', 'U']);
});

it('drops pulses that are too short', () => {
	const pulses = [
		{ start: 2, end: 5 },
		{ start: 20, end: 30 }
	];
	expect(delayed(pulses, 7, 0)).toHaveLength(2);
	expect(delayed(pulses, 7, 4)).toEqual([{ start: 27, end: 37 }]);
});
