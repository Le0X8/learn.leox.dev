import { expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { samples } from '#lib/trainer/testing.js';
import { averages, staticInvestmentTrainer } from './exercises';

it('calculates averages of a year', () => {
	const machine = { price: 9000, rest: 1000, years: 4, fixed: 500, unit: 2 };
	expect(averages(machine, 0.1, 300)).toEqual({
		depreciation: 2000,
		capital: 5000,
		interest: 500,
		fixedCost: 3000,
		cost: 3600
	});
});

it('only uses positive amounts', () => {
	for (const kind of ['costs', 'profit', 'payback', 'reverse'] as const)
		for (const difficulty of levels)
			for (const { question, givenTables = [], fields = [] } of samples(
				staticInvestmentTrainer,
				kind,
				difficulty
			)) {
				expect(question).not.toMatch(/€-|-€/);
				for (const cell of givenTables.flatMap(({ rows }) => rows.flat()))
					expect(cell).not.toMatch(/^-/);
				for (const field of fields) expect(field.answer).not.toMatch(/^-/);
			}
});
