import { describe, expect, it } from 'vitest';
import {
	actualDays,
	actualYears,
	annuityFactor,
	bondPayments,
	bondPrice,
	covariance,
	days30,
	duration,
	internalRate,
	netPresentValue,
	positiveRoot,
	savingsFactor,
	signChanges
} from './math';

describe('payments over time', () => {
	it('has factors that agree with discounting each payment', () => {
		const ones = Array.from({ length: 7 }, () => 1);
		expect(annuityFactor(0.03, 7)).toBeCloseTo(netPresentValue(0.03, [0, ...ones]));
		expect(savingsFactor(0.03, 7)).toBeCloseTo(annuityFactor(0.03, 7) * 1.03 ** 7);
		expect(annuityFactor(0, 7)).toBe(7);
		// A perpetuity in the end
		expect(annuityFactor(0.05, 2000)).toBeCloseTo(20);
	});

	it('finds internal rates', () => {
		expect(internalRate([-200, 0, 242])).toBeCloseTo(0.1);
		expect(internalRate([-100, 60, 60])).toBeCloseTo(positiveRoot(0.6, 0.6) - 1);
		expect(signChanges([-5, 0, 3, -1, -1, 4])).toBe(3);
	});
});

describe('bonds', () => {
	it('is worth its nominal value if coupon and market rate are equal', () => {
		expect(bondPrice(0.04, bondPayments(500, 0.04, 6))).toBeCloseTo(500);
	});

	it('has a duration that predicts the change of the price', () => {
		const payments = bondPayments(100, 0.03, 8);
		const change = (bondPrice(0.050001, payments) - bondPrice(0.049999, payments)) / 0.000002;
		expect(change / bondPrice(0.05, payments)).toBeCloseTo(-duration(0.05, payments) / 1.05, 4);
		expect(duration(0.05, bondPayments(100, 0, 8))).toBeCloseTo(8);
	});
});

describe('interest days', () => {
	const day = (day: number, month: number, year: number) => ({ day, month, year });

	it('counts real days and months of 30 days', () => {
		expect(actualDays(day(28, 2, 2024), day(1, 3, 2024))).toBe(2);
		expect(actualDays(day(28, 2, 2023), day(1, 3, 2023))).toBe(1);
		expect(days30(day(31, 1, 2023), day(31, 3, 2023))).toBe(60);
	});

	it('splits act/act at the end of the year', () => {
		expect(actualYears(day(31, 12, 2022), day(31, 12, 2024))).toBeCloseTo(2);
		expect(actualYears(day(1, 12, 2023), day(31, 1, 2024))).toBeCloseTo(30 / 365 + 31 / 366);
	});
});

it('calculates covariances', () => {
	expect(covariance([1, 3], [5, 1], [0.5, 0.5])).toBe(-2);
});
