import {
	int,
	pick,
	type Difficulty,
	type ExerciseTable,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { bit, wholeNumber, yesNo } from '#lib/trainer/formats.js';

/** Codewords are arrays of 0 and 1; position 1 is index 0. Parity is even. */
type Bits = readonly number[];

/** Parity bits sit at the powers of two. */
export function parityPositions(length: number): number[] {
	return [1, 2, 4, 8, 16].filter((position) => position <= length);
}

const isParity = (position: number) => Number.isInteger(Math.log2(position));

/** Positions checked by a parity bit, including itself: those with its binary digit set. */
export function covered(parity: number, length: number): number[] {
	return Array.from({ length }, (_, index) => index + 1).filter((position) => position & parity);
}

const ones = (word: Bits, positions: readonly number[]) =>
	positions.reduce((sum, position) => sum + word[position - 1], 0);

/** Data bits at their positions, parity bits 0. */
function place(data: Bits): number[] {
	const word: number[] = [];
	for (let next = 0; next < data.length;) word.push(isParity(word.length + 1) ? 0 : data[next++]);
	return word;
}

export function encode(data: Bits): number[] {
	const word = place(data);
	for (const parity of parityPositions(word.length))
		word[parity - 1] = ones(word, covered(parity, word.length)) % 2;
	return word;
}

/** Parity bits whose group has an odd number of ones. Their sum is the position of the error. */
export function failingParities(word: Bits): number[] {
	return parityPositions(word.length).filter(
		(parity) => ones(word, covered(parity, word.length)) % 2
	);
}

const randomBits = (rng: Rng, length: number) => Array.from({ length }, () => int(rng, 0, 1));

function dataLength(rng: Rng, difficulty: Difficulty): number {
	if (difficulty === 'easy') return 4;
	return difficulty === 'medium' ? 6 : int(rng, 9, 11);
}

const positionsHead = (word: Bits) => ['Position', ...word.map((_, index) => String(index + 1))];

const binaryRow = (word: Bits) => {
	const digits = word.length.toString(2).length;
	return ['Binary', ...word.map((_, index) => (index + 1).toString(2).padStart(digits, '0'))];
};

/** One row per parity bit with the bits it covers. `unknown` hides the parity bits themselves. */
function parityGroups(word: Bits, unknown: boolean): ExerciseTable {
	return {
		head: positionsHead(word),
		rows: parityPositions(word.length).map((parity, index) => [
			`Parity bit ${index + 1}`,
			...word.map((value, at) => {
				if (!((at + 1) & parity)) return '';
				return unknown && at + 1 === parity ? '?' : String(value);
			})
		])
	};
}

/** The smallest r with 2^r ≥ data bits + r + 1: the parity bits have to name every position or "no error". */
export function parityCount(dataBits: number): number {
	let count = 1;
	while (2 ** count < dataBits + count + 1) count++;
	return count;
}

/** Errors in each codeword if they are sent column by column and the transmitted bits `from` to `to` flip. */
export function burstErrors(codewords: number, from: number, to: number): number[] {
	const errors = Array<number>(codewords).fill(0);
	for (let bit = from; bit <= to; bit++) errors[(bit - 1) % codewords]++;
	return errors;
}

/** The data word that every textbook uses is left out. */
function randomData(rng: Rng, difficulty: Difficulty): number[] {
	const data = randomBits(rng, dataLength(rng, difficulty));
	return data.join('') === '1011' ? [1, 0, 0, 1] : data;
}

type Kind = 'encode' | 'check' | 'overhead' | 'burst';

export const hammingTrainer: TrainerDefinition<Kind, ExerciseTable> = {
	slug: 'hamming-trainer',
	kinds: {
		encode: 'Compute parity bits',
		check: 'Detect and locate errors',
		overhead: 'How many parity bits?',
		burst: 'Burst errors'
	},
	difficulties: {
		easy: '4 data bits, 3 parity bits',
		medium: '6 data bits, 4 parity bits',
		hard: '9 to 11 data bits, 4 parity bits'
	},
	targetSeconds: { encode: 60, check: 75, overhead: 25, burst: 45 },
	generators: {
		encode(rng, difficulty) {
			const data = randomData(rng, difficulty);
			const word = encode(data);
			const parities = parityPositions(word.length);
			return {
				question:
					'Protect these data bits with a Hamming code (even parity). Which values do the parity bits (Prüfbits) get?',
				given: [data.join('')],
				tables: [
					{
						head: positionsHead(word),
						rows: [
							binaryRow(word),
							[
								'Codeword',
								...word.map((value, at): string | Field =>
									isParity(at + 1)
										? {
												id: `bit-${at + 1}`,
												label: `Parity bit at position ${at + 1}`,
												format: bit,
												answer: String(value)
											}
										: String(value)
								)
							]
						]
					}
				],
				hint: parityGroups(word, true),
				solution: parityGroups(word, false),
				explanation: [
					'Each parity bit checks all positions whose binary form has a 1 in the same place as its own position.',
					...parities.map((parity) => {
						const others = covered(parity, word.length).filter((position) => position !== parity);
						const sum = ones(word, others);
						return `Position ${parity} checks ${others.join(', ')}: ${others.map((position) => word[position - 1]).join(' + ')} = ${sum} is ${sum % 2 ? 'odd' : 'even'}, so the parity bit is ${sum % 2}.`;
					}),
					`The codeword is ${word.join('')}.`
				]
			};
		},

		overhead(rng, difficulty) {
			const [min, max] = { easy: [5, 11], medium: [14, 57], hard: [130, 240] }[difficulty];
			const drawn = int(rng, min, max);
			// A common example.
			const data = drawn === 7 ? 6 : drawn;
			const parity = parityCount(data);
			return {
				question: `A Hamming code should correct one wrong bit in blocks of ${data} data bits. How many parity bits does it need?`,
				fields: [
					{
						id: 'parity',
						label: 'Parity bits',
						german: 'Prüfbits',
						format: wholeNumber,
						answer: String(parity)
					},
					{
						id: 'total',
						label: 'Length of the codeword in bits',
						german: 'Länge des Codeworts',
						format: wholeNumber,
						answer: String(data + parity)
					}
				],
				explanation: [
					'The results of r parity checks must be able to name every position of the codeword, or “no error”: 2^r ≥ data bits + r + 1.',
					`r = ${parity - 1} is too small: 2^${parity - 1} = ${2 ** (parity - 1)} < ${data + parity}.`,
					`r = ${parity} is enough: 2^${parity} = ${2 ** parity} ≥ ${data + parity + 1}.`,
					`The codeword has ${data} + ${parity} = ${data + parity} bits.`
				]
			};
		},

		burst(rng, difficulty) {
			const codewords = { easy: int(rng, 3, 4), medium: int(rng, 4, 6), hard: int(rng, 6, 9) }[
				difficulty
			];
			const length = difficulty === 'easy' ? 7 : pick(rng, [10, 11, 13]);
			const size = int(rng, Math.max(2, codewords - 2), codewords + 3);
			const from = int(rng, 2, codewords * length - size);
			const to = from + size - 1;
			const errors = burstErrors(codewords, from, to);
			const most = Math.max(...errors);
			return {
				question: `${codewords} Hamming codewords of ${length} bits each are written below each other, one per row. They are sent column by column, each column from top to bottom. A burst (Bündelfehler) flips the transmitted bits ${from} to ${to}. Each codeword can correct one wrong bit.`,
				fields: [
					{
						id: 'most',
						label: 'Most wrong bits in a single codeword',
						format: wholeNumber,
						answer: String(most)
					},
					{
						id: 'repaired',
						label: 'Can the receiver restore all data?',
						format: yesNo,
						answer: most === 1 ? 'yes' : 'no'
					},
					{
						id: 'first',
						label: `Codeword (row) that transmitted bit ${from} belongs to`,
						format: wholeNumber,
						answer: String(((from - 1) % codewords) + 1)
					},
					{
						id: 'limit',
						label: 'Longest burst that can always be repaired, in bits',
						format: wholeNumber,
						answer: String(codewords)
					}
				],
				explanation: [
					`A column has ${codewords} bits, one of each codeword. So neighboring bits on the line belong to different codewords.`,
					`Bit ${from} is in row ((${from} − 1) mod ${codewords}) + 1 = ${((from - 1) % codewords) + 1}.`,
					`The burst has ${size} bits. ${most === 1 ? `That is at most ${codewords}, so no codeword has more than one wrong bit.` : `That is more than ${codewords}, so it gets to some rows ${most === 2 ? 'twice' : 'several times'}.`}`,
					'Without this rearrangement, even a burst of two bits could destroy a codeword.'
				]
			};
		},

		check(rng, difficulty) {
			const sent = encode(randomData(rng, difficulty));
			const error = rng() < 0.25 ? 0 : int(rng, 1, sent.length);
			const word = sent.map((value, at) => (at + 1 === error ? 1 - value : value));
			const failing = failingParities(word);
			return {
				question:
					'This Hamming codeword (even parity) arrives over a noisy line that flips one bit at most. Which parity checks pass, and which bit was flipped?',
				given: [word.join('')],
				givenTables: [
					{
						head: positionsHead(word),
						rows: [binaryRow(word), ['Received', ...word.map(String)]]
					}
				],
				fields: [
					...parityPositions(word.length).map((parity, index): Field => ({
						id: `parity-${parity}`,
						label: `Parity bit ${index + 1} (position ${parity}) correct?`,
						german: `${index + 1}. Prüfbit korrekt?`,
						format: yesNo,
						answer: failing.includes(parity) ? 'no' : 'yes'
					})),
					{
						id: 'position',
						label: 'Position of the error (0 if there is none)',
						german: 'Position des Fehlers',
						format: wholeNumber,
						answer: String(error)
					}
				],
				hint: parityGroups(word, false),
				solution: parityGroups(word, false),
				explanation: [
					...parityPositions(word.length).map((parity, index) => {
						const sum = ones(word, covered(parity, word.length));
						return `Parity bit ${index + 1} checks ${covered(parity, word.length).join(', ')}: ${sum} ${sum === 1 ? 'one' : 'ones'}, ${sum % 2 ? 'odd, so it is wrong' : 'even, so it is correct'}.`;
					}),
					error
						? `Add the positions of the wrong parity bits: ${failing.join(' + ')}${failing.length > 1 ? ` = ${error}` : ''}. Flip bit ${error} to get ${sent.join('')}.`
						: 'All parity bits are correct, so the codeword arrived without errors.'
				]
			};
		}
	}
};
