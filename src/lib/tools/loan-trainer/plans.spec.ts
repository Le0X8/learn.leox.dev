import { describe, expect, it } from 'vitest';
import { netPresentValue } from '#lib/finance/math.js';
import { loanTypes, repaymentPlan, residualDebt } from './plans';

describe.each(loanTypes)('%s', (type) => {
	const plan = repaymentPlan(type, 9000, 0.07, 6);

	it('is paid off at the end', () => {
		expect(plan).toHaveLength(6);
		expect(plan.at(-1)!.end).toBeCloseTo(0);
		expect(plan.reduce((sum, { principal }) => sum + principal, 0)).toBeCloseTo(9000);
	});

	it('has payments worth the loan', () => {
		const payments = plan.map(({ payment }) => payment);
		expect(netPresentValue(0.07, [-9000, ...payments])).toBeCloseTo(0);
	});
});

it('knows the shape of each type', () => {
	const payments = (type: (typeof loanTypes)[number]) =>
		repaymentPlan(type, 1000, 0.1, 2).map(({ payment }) => Math.round(payment * 100) / 100);
	expect(loanTypes.map(payments)).toEqual([
		[100, 1100],
		[0, 1210],
		[600, 550],
		[576.19, 576.19]
	]);
});

it('calculates the debt that is left', () => {
	const plan = repaymentPlan('Annuity loan', 9000, 0.07, 6);
	expect(residualDebt(9000, 0.07, plan[0].payment, 4)).toBeCloseTo(plan[3].end);
});
