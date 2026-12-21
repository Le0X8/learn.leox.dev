/**
 * Answers that are decimal numbers. They count as correct if they are close enough, as nobody rounds
 * in exactly the same way, and may be typed as a calculation, such as `500 * 1.03^4`.
 */

import { int, type ExerciseTable, type Field, type Rng } from '#lib/trainer/exercise.js';

const functions: Record<string, (x: number) => number> = {
	ln: Math.log,
	exp: Math.exp,
	sqrt: Math.sqrt
};

/** Value of a calculation, or null if it can't be read. A comma is a decimal separator here. */
export function evaluate(text: string): number | null {
	const tokens = text
		.toLowerCase()
		.replaceAll(',', '.')
		.replace(/\*\*/g, '^')
		.match(/\d+(?:\.\d+)?%?|\.\d+|ln|exp|sqrt|e|[-−+*/·×÷:^()√]|\S/g);
	if (!tokens) return null;
	let position = 0;
	const accept = (...expected: string[]) =>
		expected.includes(tokens[position]) ? tokens[position++] : undefined;

	function sum(): number {
		let value = product();
		for (let sign; (sign = accept('+', '-', '−'));)
			value = sign === '+' ? value + product() : value - product();
		return value;
	}
	function product(): number {
		let value = signed();
		for (let sign; (sign = accept('*', '·', '×', '/', ':', '÷'));)
			value = '*·×'.includes(sign) ? value * signed() : value / signed();
		return value;
	}
	function signed(): number {
		return accept('-', '−') ? -signed() : power();
	}
	function power(): number {
		const base = atom();
		return accept('^') ? base ** signed() : base;
	}
	function atom(): number {
		const token = tokens![position++] ?? '';
		if (/^[\d.]/.test(token))
			return token.endsWith('%') ? Number(token.slice(0, -1)) / 100 : Number(token);
		if (token === 'e') return Math.E;
		if (token === '√') return Math.sqrt(atom());
		if (token === '(' || Object.hasOwn(functions, token)) {
			if (token !== '(' && !accept('(')) return NaN;
			const value = sum();
			if (!accept(')')) return NaN;
			return token === '(' ? value : functions[token](value);
		}
		return NaN;
	}

	const value = sum();
	return position === tokens.length && Number.isFinite(value) ? value : null;
}

/** All numbers an input can mean: 1.234 is a decimal number in English, but a thousand in German. */
export function readNumber(input: string): number[] {
	const text = input.replace(/[\s€]|%$/g, '').replace('−', '-');
	if (!/^-?[\d.,]*\d$/.test(text)) {
		const value = evaluate(text);
		return value === null ? [] : [value];
	}
	const sign = text.startsWith('-') ? -1 : 1;
	const digits = text.replace('-', '');
	const found: number[] = [];
	for (const [decimal, group] of [
		['.', ','],
		[',', '.']
	]) {
		const [whole, fraction = '', ...rest] = digits.split(decimal);
		const groups = whole.split(group);
		const isGrouped =
			groups.length === 1 ||
			(/^[1-9]\d{0,2}$/.test(groups[0]) && groups.slice(1).every((part) => /^\d{3}$/.test(part)));
		if (rest.length || !isGrouped || !/^\d*$/.test(fraction)) continue;
		const value = sign * Number(`${groups.join('') || 0}.${fraction || 0}`);
		if (!found.includes(value)) found.push(value);
	}
	return found;
}

/** Rounded, with thousands separators. */
export function show(value: number, decimals = 2): string {
	const text = value.toLocaleString('en-US', {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals
	});
	return /[1-9]/.test(text) ? text : text.replace('-', '');
}

/** Without zeros at the end. */
export const short = (value: number, decimals = 4) =>
	value.toLocaleString('en-US', { maximumFractionDigits: decimals });

export const euro = (value: number) =>
	`${value < 0 ? '-' : ''}€${show(Math.abs(value), Number.isInteger(Math.round(value * 100) / 100) ? 0 : 2)}`;

export const percent = (rate: number, decimals = 4) => `${short(rate * 100, decimals)}%`;

/** A typical wrong result, and what went wrong. */
export interface Mistake {
	value: number;
	note: string;
}

export interface NumberField extends Field {
	value: number;
	decimals: number;
	mistakes: Mistake[];
	/** Added to the options of exam-style questions. */
	unit: string;
}

export interface NumberOptions {
	id: string;
	/** With the unit. */
	label: string;
	german?: string;
	/** Rates in percent, not as a fraction. */
	value: number;
	decimals?: number;
	unit?: string;
	mistakes?: Mistake[];
	/** The size of the numbers it is calculated from, if the result is much smaller. */
	scale?: number;
	/** Has to be exact, such as a number of years. */
	exact?: boolean;
}

export function numberField(options: NumberOptions): NumberField {
	const { id, label, german, value, exact = false, scale = Math.abs(value) } = options;
	const { decimals = exact ? 0 : 2, unit = '' } = options;
	const tolerance = exact ? 1e-6 : Math.max(0.51 * 10 ** -decimals, scale * 0.0005);
	const isNear = (a: number, b: number, factor = 1) => Math.abs(a - b) <= tolerance * factor;
	const mistakes = (options.mistakes ?? []).filter((mistake) => !isNear(mistake.value, value, 2));
	const answer = show(value, decimals);
	const findMistake = (typed: number) => mistakes.find((mistake) => isNear(mistake.value, typed));
	return {
		id,
		label,
		german,
		value,
		decimals,
		mistakes,
		unit,
		answer,
		format: {
			control: 'text',
			help: 'Enter a number, such as 1234.56, or a calculation, such as 500 * 1.03^4.',
			width: 10,
			normalize(input) {
				const typed = readNumber(input);
				if (!typed.length) return null;
				if (typed.some((number) => isNear(number, value))) return answer;
				return String(typed.find(findMistake) ?? typed[0]);
			}
		},
		diagnose(wrong) {
			const typed = Number(wrong);
			const mistake = findMistake(typed);
			if (mistake) return mistake.note;
			if (value !== 0 && isNear(-typed, value)) return 'Check the sign.';
			if (unit === '%' && isNear(typed * 100, value)) return 'Enter the rate in percent.';
			if (!exact && Math.abs(typed - value) < Math.abs(value) * 0.01)
				return 'Very close. Keep more decimal places in the steps before.';
			return undefined;
		}
	};
}

export const euroField = (options: NumberOptions) => numberField({ unit: '€', ...options });

/** `value` and the values of mistakes as fractions. */
export const rateField = ({ value, mistakes, ...options }: NumberOptions) =>
	numberField({
		unit: '%',
		...options,
		value: value * 100,
		mistakes: mistakes?.map((mistake) => ({ ...mistake, value: mistake.value * 100 }))
	});

/** One of the numbers from `min` to `max` in steps, without rounding errors. */
export const step = (rng: Rng, min: number, max: number, size: number) =>
	Number((min + size * int(rng, 0, Math.round((max - min) / size))).toFixed(6));

/** Cash flows over time as a table. Empty cells for undefined ones. */
export const flowTable = (
	rows: readonly { name: string; flows: readonly number[]; from?: number }[],
	decimals = 2
): ExerciseTable => {
	const last = Math.max(...rows.map(({ flows, from = 0 }) => from + flows.length - 1));
	const first = Math.min(...rows.map(({ from = 0 }) => from));
	const times = Array.from({ length: last - first + 1 }, (_, index) => first + index);
	return {
		head: ['t', ...times.map(String)],
		rows: rows.map(({ name, flows, from = 0 }) => [
			name,
			...times.map((t) => (flows[t - from] === undefined ? '' : short(flows[t - from], decimals)))
		])
	};
};
