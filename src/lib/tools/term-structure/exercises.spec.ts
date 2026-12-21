import { expect, it } from 'vitest';
import { bondPayments } from '#lib/finance/math.js';
import type { NumberField } from '#lib/finance/numbers.js';
import { samples } from '#lib/trainer/testing.js';
import { bootstrap, forwardRate, presentValue, shapeOf, termStructureTrainer } from './exercises';

it('recognizes shapes', () => {
	expect(shapeOf([0.01, 0.02, 0.03])).toBe('Normal');
	expect(shapeOf([0.03, 0.02])).toBe('Inverse');
	expect(shapeOf([0.02, 0.02, 0.02])).toBe('Flat');
	expect(shapeOf([0.02, 0.03, 0.03])).toBe('Irregular');
});

it('finds the spot rates behind prices', () => {
	const spots = [0.012, 0.019, 0.023];
	const bonds = [0.04, 0.01, 0.06].map((coupon, index) => ({
		coupon,
		price: presentValue(spots, bondPayments(1, coupon, index + 1))
	}));
	bootstrap(bonds).forEach((rate, index) => expect(rate).toBeCloseTo(spots[index]));
});

it('has forward rates that connect the spot rates', () => {
	const spots = [0.012, 0.019, 0.023];
	expect(1.012 * (1 + forwardRate(spots, 1, 3)) ** 2).toBeCloseTo(1.023 ** 3);
});

it('gets back the spot rates from forward rates', () => {
	for (const { question, fields } of samples(termStructureTrainer, 'from-forward', 'hard')) {
		const [third, early, late] = question
			.match(/-?[\d.]+(?=%)/g)!
			.map((rate) => Number(rate) / 100);
		const [first, fifth] = fields!.map((field) => (field as NumberField).value / 100);
		expect((1 + first) * (1 + early) ** 2).toBeCloseTo((1 + third) ** 3, 6);
		expect((1 + fifth) ** 5).toBeCloseTo((1 + third) ** 3 * (1 + late) ** 2, 6);
	}
});
