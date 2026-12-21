import { expect, it } from 'vitest';
import { simulateMachines } from './machines';

it('buys machines from depreciation', () => {
	const plan = simulateMachines(9, 100, 3, 5);
	expect(plan.map(({ machines }) => machines)).toEqual([9, 12, 16, 12, 13]);
	expect(plan[3]).toMatchObject({
		year: 4,
		machines: 12,
		depreciation: 400,
		bought: 4,
		retired: 3
	});
	expect(plan[3].rest).toBeCloseTo(33.33);
});

it('never spends more than it has', () => {
	for (const { rest } of simulateMachines(7, 40, 4, 30)) {
		expect(rest).toBeGreaterThanOrEqual(-1e-9);
		expect(rest).toBeLessThan(40);
	}
});

it('approaches the factor 2n / (n + 1)', () => {
	const plan = simulateMachines(1000, 1, 5, 200);
	expect(plan.at(-1)!.machines / 1000).toBeCloseTo(10 / 6, 1);
});
