import { describe, expect, it } from 'vitest';
import { check } from '#lib/trainer/exercise.js';
import { euro, euroField, evaluate, numberField, rateField, readNumber, show } from './numbers';

describe('evaluate', () => {
	it.each([
		['500 * 1.03^2', 530.45],
		['2+3*4', 14],
		['-2^2', -4],
		['2^3^2', 512],
		['2^-1', 0.5],
		['(1 + 5%) · 200', 210],
		['100 / (1,1 − 1)', 1000],
		['ln(e)', 1],
		['√(9) + sqrt(16)', 7]
	])('%s', (text, value) => {
		expect(evaluate(text)).toBeCloseTo(value);
	});

	it.each(['', '2 +', '(3', 'abc', '1/0', '2 3', 'ln 4'])('rejects "%s"', (text) => {
		expect(evaluate(text)).toBeNull();
	});
});

describe('readNumber', () => {
	it.each([
		['1234.56', [1234.56]],
		['1,234.56', [1234.56]],
		['1.234,56 €', [1234.56]],
		['−12,5%', [-12.5]],
		['1.234', [1.234, 1234]],
		['1.234.567', [1234567]],
		['0,125', [0.125]],
		['1,23,4', []],
		['.', []]
	])('%s', (text, values) => {
		expect(readNumber(text).sort((a, b) => a - b)).toEqual(values);
	});
});

describe('numberField', () => {
	const field = euroField({
		id: 'a',
		label: 'Value',
		value: 1234.567,
		mistakes: [{ value: 1100, note: 'Interest is missing.' }]
	});
	const answer = (text: string) => check(field, text);

	it('accepts rounded answers in both notations', () => {
		for (const text of ['1234.57', '1.234,57', '1,234.6', '1235', '1234,567 €'])
			expect(answer(text), text).toEqual({ status: 'correct' });
	});

	it('explains typical mistakes', () => {
		expect(answer('1100')).toEqual({ status: 'wrong', note: 'Interest is missing.' });
		expect(answer('-1234.57')).toEqual({ status: 'wrong', note: 'Check the sign.' });
		expect(answer('1240')).toMatchObject({ status: 'wrong', note: /Very close/ });
		expect(answer('5')).toEqual({ status: 'wrong', note: undefined });
		expect(answer('many')).toMatchObject({ status: 'malformed' });
	});

	it('is strict about whole numbers', () => {
		const years = numberField({ id: 'n', label: 'Years', value: 12, exact: true });
		expect(check(years, '12')).toEqual({ status: 'correct' });
		expect(check(years, '11.99')).toMatchObject({ status: 'wrong' });
	});

	it('expects rates in percent', () => {
		const rate = rateField({ id: 'r', label: 'Rate', value: 0.0525 });
		expect(rate.answer).toBe('5.25');
		expect(check(rate, '5,25 %')).toEqual({ status: 'correct' });
		expect(check(rate, '0.0525')).toEqual({ status: 'wrong', note: 'Enter the rate in percent.' });
	});
});

it('formats amounts', () => {
	expect(euro(-1234.5)).toBe('-€1,234.50');
	expect(euro(3000)).toBe('€3,000');
	expect(show(-0.001)).toBe('0.00');
});
