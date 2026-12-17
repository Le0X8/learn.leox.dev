/** Values of `std_logic` (IEEE 1164), what several drivers result in, and logic operators. */

export const values = ['U', 'X', '0', '1', 'Z', 'W', 'L', 'H', '-'] as const;
export type Value = (typeof values)[number];

const strength = (value: Value) => (value === 'Z' ? 0 : 'WLH'.includes(value) ? 1 : 2);

function resolvePair(a: Value, b: Value): Value {
	if (a === 'U' || b === 'U') return 'U';
	if (a === '-' || b === '-') return 'X';
	if (a === b) return a;
	if (strength(a) !== strength(b)) return strength(a) > strength(b) ? a : b;
	return strength(a) === 2 ? 'X' : 'W';
}

/** The value of a signal with several drivers. */
export const resolve = (drivers: readonly Value[]): Value => drivers.reduce(resolvePair);

/** Operators don't care about the strength. */
export const level = (value: Value): 'U' | 'X' | '0' | '1' =>
	value === 'U'
		? 'U'
		: value === '0' || value === 'L'
			? '0'
			: value === '1' || value === 'H'
				? '1'
				: 'X';

/** `dominant` decides alone: 0 for AND, 1 for OR. */
function combine(dominant: '0' | '1', a: Value, b: Value) {
	const levels = [level(a), level(b)];
	if (levels.includes(dominant)) return dominant;
	if (levels.includes('U')) return 'U';
	if (levels.includes('X')) return 'X';
	return dominant === '0' ? '1' : '0';
}

export const and = (a: Value, b: Value) => combine('0', a, b);
export const or = (a: Value, b: Value) => combine('1', a, b);

export interface Pulse {
	start: number;
	end: number;
}

/** What a delayed assignment lets through: everything if `reject` is 0, or else only longer pulses. */
export const delayed = (pulses: readonly Pulse[], delay: number, reject: number): Pulse[] =>
	pulses
		.filter(({ start, end }) => end - start >= reject)
		.map(({ start, end }) => ({ start: start + delay, end: end + delay }));
