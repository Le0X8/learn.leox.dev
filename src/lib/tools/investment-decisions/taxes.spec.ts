import { expect, it } from 'vitest';
import { taxedYears } from './taxes';

it('taxes the profit after depreciation', () => {
	expect(taxedYears(300, [150, 80, 200], 0.4).map(({ tax }) => tax)).toEqual([20, -8, 40]);
	expect(taxedYears(300, [150, 80, 200], 0.4)[0].net).toBe(130);
});

it('carries losses forward until they are used up', () => {
	const taxable = taxedYears(400, [40, 130, 150, 200], 0.5, 'carry').map((year) => year.taxable);
	expect(taxable).toEqual([0, 0, 20, 100]);
});
