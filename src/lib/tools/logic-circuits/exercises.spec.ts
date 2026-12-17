import { expect, it } from 'vitest';
import { samples } from '#lib/trainer/testing.js';
import { logicCircuitsTrainer, priority } from './exercises';

it('finds the input with priority', () => {
	expect(priority('0110')).toBe(2);
	expect(priority('0110', true)).toBe(1);
	expect(priority('0000')).toBeUndefined();
});

it('never asks for the most common example', () => {
	for (const { code } of samples(logicCircuitsTrainer, 'gates', 'hard'))
		expect(code!.includes('p or q') && code!.includes('r or s') && code!.includes('m and n')).toBe(
			false
		);
});
