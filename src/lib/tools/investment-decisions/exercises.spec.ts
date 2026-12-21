import { describe, expect, it } from 'vitest';
import { samples } from '#lib/trainer/testing.js';
import { bestProgram, investmentDecisionsTrainer } from './exercises';

describe('bestProgram', () => {
	const projects = [
		{ name: 'A', price: 60, value: 30 },
		{ name: 'B', price: 50, value: 22 },
		{ name: 'C', price: 50, value: 21 }
	];

	it('uses the budget better than the highest ratio would', () => {
		expect(bestProgram(projects, 100).map(({ name }) => name)).toEqual(['B', 'C']);
	});

	it('stays within the budget', () => {
		expect(bestProgram(projects, 40)).toEqual([]);
		expect(bestProgram(projects, 160)).toHaveLength(3);
	});
});

it('pays the money back within the given years', () => {
	for (const difficulty of ['easy', 'medium', 'hard'] as const)
		for (const { fields } of samples(investmentDecisionsTrainer, 'payback', difficulty))
			for (const field of fields!.filter(({ id }) => id !== 'sum'))
				expect(Number(field.answer)).toBeGreaterThan(0);
});

it('makes a loss in the first year only if losses are carried forward', () => {
	for (const { tables } of samples(investmentDecisionsTrainer, 'taxes', 'hard')) {
		const first = tables![0].rows[0][1];
		expect(typeof first === 'string' ? first : first.answer).toBe('0.00');
	}
});
