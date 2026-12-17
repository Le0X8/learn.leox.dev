import { expect, it } from 'vitest';
import { count, nextMatch, shiftLeft, shiftRight } from './machines';

it('shifts in both directions', () => {
	expect(shiftRight('10010', '1')).toBe('11001');
	expect(shiftLeft('10010', '1')).toBe('00101');
});

it('detects the same matches as a search', () => {
	for (const pattern of ['110', '1010', '00100']) {
		for (let number = 0; number < 256; number++) {
			const input = number.toString(2).padStart(8, '0');
			let state = 0;
			[...input].forEach((bit, index) => {
				state = nextMatch(pattern, state, bit);
				expect(state === pattern.length).toBe(input.slice(0, index + 1).endsWith(pattern));
			});
		}
	}
});

it('counts with and without starting again', () => {
	const up = { enable: 1, down: 0, reset: 0 };
	expect(count(5, up, 5, true)).toBe(0);
	expect(count(5, up, 5, false)).toBe(5);
	expect(count(0, { ...up, down: 1 }, 5, true)).toBe(5);
	expect(count(3, { ...up, enable: 0 }, 5, true)).toBe(3);
	expect(count(3, { ...up, reset: 1 }, 5, true)).toBe(0);
});
