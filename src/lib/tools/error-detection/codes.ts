/** Codes that detect errors, on strings of 0 and 1. */

export const flip = (word: string, at: number) =>
	word.slice(0, at) + (word[at] === '1' ? '0' : '1') + word.slice(at + 1);

export const xor = (a: string, b: string) =>
	[...a].map((digit, index) => (digit === b[index] ? '0' : '1')).join('');

/** One subtraction of the long division: the generator is put below the word at this offset. */
export interface DivisionStep {
	offset: number;
	before: string;
	after: string;
}

/** Division without carries (modulo 2). The remainder has one digit less than the generator. */
export function divide(dividend: string, generator: string) {
	const steps: DivisionStep[] = [];
	let rest = dividend;
	for (let offset = 0; offset + generator.length <= rest.length; offset++) {
		if (rest[offset] === '0') continue;
		const end = offset + generator.length;
		const after = rest.slice(0, offset) + xor(rest.slice(offset, end), generator) + rest.slice(end);
		steps.push({ offset, before: rest, after });
		rest = after;
	}
	return { remainder: rest.slice(1 - generator.length), steps };
}

export function crc(data: string, generator: string): string {
	return divide(data + '0'.repeat(generator.length - 1), generator).remainder;
}

/** `1011` is x^3 + x + 1. */
export function polynomial(word: string): string {
	return [...word]
		.map((digit, index) => ({ digit, power: word.length - 1 - index }))
		.filter(({ digit }) => digit === '1')
		.map(({ power }) => (power > 1 ? `x^${power}` : power ? 'x' : '1'))
		.join(' + ');
}

const parity = (bits: readonly number[]) => bits.reduce((sum, bit) => sum + bit, 0) % 2;

/** Adds a parity bit to each row and then to each column, so that all have an even number of ones. */
export function addParity(data: readonly (readonly number[])[]): number[][] {
	const rows = data.map((row) => [...row, parity(row)]);
	return [...rows, rows[0].map((_, column) => parity(rows.map((row) => row[column])))];
}

/** Rows and columns with an odd number of ones, counted from 1. */
export function failingParities(block: readonly (readonly number[])[]) {
	const odd = (lines: readonly (readonly number[])[]) =>
		lines.flatMap((line, index) => (parity(line) ? [index + 1] : []));
	return {
		rows: odd(block),
		columns: odd(block[0].map((_, column) => block.map((row) => row[column])))
	};
}

export const distance = (a: string, b: string) =>
	[...a].filter((digit, index) => digit !== b[index]).length;

/** Smallest distance between any two codewords. */
export function minimumDistance(words: readonly string[]): number {
	return Math.min(
		...words.flatMap((word, index) => words.slice(index + 1).map((other) => distance(word, other)))
	);
}
