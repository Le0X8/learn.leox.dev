import { expect, it } from 'vitest';
import { measure, violations } from './timing';

const limits = { cycle: 80, pulse: 12, setup: 16, late: 30 };
const access = { address: 10, data: 30, falls: 46, rises: 58, nextAddress: 90 };

it('accepts an access that just fulfills every rule', () => {
	expect(measure(access)).toEqual({ cycle: 80, pulse: 12, setup: 16, late: 20 });
	expect(violations(access, limits)).toEqual([]);
});

it('finds violations', () => {
	expect(violations({ ...access, data: 41 }, limits)).toEqual(['setup', 'late']);
	expect(violations({ ...access, rises: 57, nextAddress: 89 }, limits)).toEqual(['cycle', 'pulse']);
	// Data that is there before the address is early enough.
	expect(violations({ ...access, data: 2 }, limits)).toEqual([]);
});
