import {
	int,
	pick,
	type AnswerFormat,
	type Difficulty,
	type ExerciseTable,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { bit, bits, choice, wholeNumber, yesNo } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import {
	addParity,
	crc,
	distance,
	divide,
	failingParities,
	flip,
	minimumDistance,
	polynomial,
	xor
} from './codes';

const randomBits = (rng: Rng, length: number) =>
	Array.from({ length }, () => int(rng, 0, 1)).join('');

const generators = {
	easy: ['101', '111', '1011', '1101'],
	medium: ['1001', '1101', '10101', '11001'],
	hard: ['10111', '11001', '110101', '101001', '101111']
} as const;

/** Starts with a 1, so that the division begins on the left. */
function randomData(rng: Rng, difficulty: Difficulty): string {
	const [min, max] = { easy: [4, 5], medium: [6, 8], hard: [9, 11] }[difficulty];
	return `1${randomBits(rng, int(rng, min, max) - 1)}`;
}

/** The long division as it would be written on paper. */
function divisionTable(dividend: string, generator: string): ExerciseTable {
	const { steps, remainder } = divide(dividend, generator);
	// Normal spaces would collapse.
	const indent = (count: number) => '\u00a0'.repeat(count);
	return {
		caption: 'Division modulo 2',
		head: ['', 'Bits'],
		rows: [
			['Start', dividend],
			...steps.flatMap(({ offset, after }) => [
				['XOR generator', indent(offset) + generator],
				['=', indent(offset) + after.slice(offset)]
			]),
			['Remainder', indent(dividend.length - remainder.length) + remainder]
		]
	};
}

const remainderField = (remainder: string): Field => ({
	id: 'remainder',
	label: `Remainder (${remainder.length} bits)`,
	german: 'Rest',
	format: bits,
	answer: remainder,
	diagnose: (wrong) =>
		wrong.length !== remainder.length
			? `It always has ${remainder.length} bits, one less than the generator. Keep zeros on the left.`
			: undefined
});

const blockSizes = {
	easy: [3, 3],
	medium: [4, 4],
	hard: [4, 6]
} as const;

const randomBlock = (rng: Rng, rows: number, columns: number) =>
	Array.from({ length: rows }, () => [...randomBits(rng, columns)].map(Number));

const columnNames = (count: number) => Array.from({ length: count }, (_, index) => `C${index + 1}`);

const conclusions = [
	'No error is noticed',
	'One wrong bit can be corrected',
	'Errors are noticed, but can’t be corrected'
] as const;

function damageBlock(rng: Rng, block: readonly (readonly number[])[], errors: 0 | 1 | 2 | 4) {
	const rows = block.length;
	const columns = block[0].length;
	const row = int(rng, 0, rows - 1);
	const column = int(rng, 0, columns - 1);
	const otherRow = (row + int(rng, 1, rows - 1)) % rows;
	const otherColumn = (column + int(rng, 1, columns - 1)) % columns;
	const wrong = [
		[row, column],
		[row, otherColumn],
		[otherRow, column],
		[otherRow, otherColumn]
	].slice(0, errors);
	return block.map((line, r) =>
		line.map((value, c) => (wrong.some(([y, x]) => y === r && x === c) ? 1 - value : value))
	);
}

/** Different words with at least this distance from each other. */
function randomCode(rng: Rng, count: number, length: number, atLeast: number): string[] {
	const words: string[] = [];
	while (words.length < count) {
		const word = randomBits(rng, length);
		if (words.every((other) => distance(word, other) >= atLeast)) words.push(word);
	}
	return words;
}

const smallNumber: AnswerFormat = { ...wholeNumber, help: 'Enter a whole number.' };

type Kind = 'crc' | 'crc-check' | 'parity' | 'parity-check' | 'distance' | 'limits';

export const errorDetectionTrainer: TrainerDefinition<Kind, ExerciseTable> = {
	slug: 'error-detection',
	kinds: {
		crc: 'Compute a CRC',
		'crc-check': 'Check received data with CRC',
		parity: 'Compute parity bits',
		'parity-check': 'Find errors with 2D parity',
		distance: 'Hamming distance of a code',
		limits: 'Which errors are noticed?'
	},
	difficulties: {
		easy: 'Short words',
		medium: 'Longer words and generators',
		hard: 'Generators as polynomials, several errors'
	},
	targetSeconds: {
		crc: 75,
		'crc-check': 75,
		parity: 40,
		'parity-check': 45,
		distance: 35,
		limits: 25
	},
	generators: {
		crc(rng, difficulty) {
			const generator = pick(rng, generators[difficulty]);
			const data = randomData(rng, difficulty);
			const degree = generator.length - 1;
			const remainder = crc(data, generator);
			const shown = difficulty === 'hard' ? polynomial(generator) : generator;
			return {
				question:
					'Protect these data bits (D) with a cyclic redundancy check (CRC, zyklische Redundanzprüfung) and this generator (G). What is the remainder, and which bits are sent?',
				given: [`D = ${data}`, `G = ${shown}`],
				fields: [
					remainderField(remainder),
					{
						id: 'codeword',
						label: 'Bits that are sent',
						german: 'Gesendetes Codewort',
						format: bits,
						answer: data + remainder,
						diagnose: (wrong) =>
							wrong === data + '0'.repeat(degree)
								? 'The zeros only make room. Replace them with the remainder.'
								: undefined
					}
				],
				solution: divisionTable(data + '0'.repeat(degree), generator),
				explanation: [
					...(difficulty === 'hard'
						? [`Every power of x stands for a position, so ${shown} is ${generator}.`]
						: []),
					`The generator has ${generator.length} bits, so append ${degree} zeros to the data: ${data}${'0'.repeat(degree)}.`,
					'Divide modulo 2: write the generator below the leftmost 1 and combine both with XOR, without any carries. Repeat this until fewer bits than the generator are left.',
					`The remainder ${remainder} replaces the zeros: ${data}${remainder}. This word can be divided by the generator without a remainder.`
				]
			};
		},

		'crc-check'(rng, difficulty) {
			const generator = pick(rng, generators[difficulty]);
			const data = randomData(rng, difficulty);
			const sent = data + crc(data, generator);
			const damage = pick(rng, ['none', 'one', 'two', 'two', 'hidden'] as const);
			let received = sent;
			if (damage === 'hidden') {
				// An error pattern that is a multiple of the generator. The first bit stays a 1.
				const offset = int(rng, 1, sent.length - generator.length);
				const end = offset + generator.length;
				received =
					sent.slice(0, offset) + xor(sent.slice(offset, end), generator) + sent.slice(end);
			} else if (damage !== 'none') {
				const first = int(rng, 1, sent.length - 2);
				received = flip(received, first);
				if (damage === 'two') received = flip(received, int(rng, first + 1, sent.length - 1));
			}
			const { remainder } = divide(received, generator);
			const accepted = !remainder.includes('1');
			const shown = difficulty === 'hard' ? polynomial(generator) : generator;
			return {
				question:
					'These bits arrive, including their CRC. The receiver divides them by the generator (G). Which remainder does it get, and does it accept them?',
				given: [`T = ${received}`, `G = ${shown}`],
				fields: [
					remainderField(remainder),
					{
						id: 'accepted',
						label: 'Does the receiver accept them?',
						german: 'Werden sie akzeptiert?',
						format: yesNo,
						answer: accepted ? 'yes' : 'no'
					}
				],
				solution: divisionTable(received, generator),
				explanation: [
					...(difficulty === 'hard' ? [`${shown} is ${generator}.`] : []),
					'The CRC is already part of the received bits, so nothing is appended this time.',
					accepted
						? `The remainder ${remainder} consists of zeros only, so the receiver accepts the bits.`
						: `The remainder ${remainder} isn’t zero, so something was changed on the way.`,
					...(accepted && received !== sent
						? [
								`They are damaged nevertheless: ${sent} was sent. The error pattern is a multiple of the generator, which stays unnoticed (Restfehler). With 16 or 32 check bits, this is very unlikely.`
							]
						: [])
				]
			};
		},

		parity(rng, difficulty) {
			const [rows, columns] = blockSizes[difficulty];
			const data = randomBlock(rng, rows, columns);
			const block = addParity(data);
			const twoDimensional = difficulty !== 'easy';
			const field = (id: string, label: string, value: number): Field => ({
				id,
				label,
				format: bit,
				answer: String(value)
			});
			return {
				question: twoDimensional
					? 'Add two-dimensional parity (Kreuzparität) to these bits, so that every row and every column has an even number of ones.'
					: 'Add a parity bit (Paritätsbit) to each of these words, so that every row has an even number of ones.',
				tables: [
					{
						head: ['', ...columnNames(columns), 'Parity'],
						rows: [
							...data.map((row, index) => [
								`Row ${index + 1}`,
								...row.map(String),
								field(`row-${index + 1}`, `Parity bit of row ${index + 1}`, block[index][columns])
							]),
							...(twoDimensional
								? [
										[
											'Parity',
											...block[rows].map((value, index) =>
												field(
													`column-${index + 1}`,
													index === columns
														? 'Parity bit of the parity bits'
														: `Parity bit of column ${index + 1}`,
													value
												)
											)
										]
									]
								: [])
						]
					}
				],
				explanation: [
					...data.map((row, index) => {
						const ones = row.filter(Boolean).length;
						return `Row ${index + 1} has ${ones} ${ones === 1 ? 'one' : 'ones'}, so its parity bit is ${ones % 2}.`;
					}),
					...(twoDimensional
						? [
								`The last row does the same for the columns: ${block[rows].join(' ')}. Its last bit fits both the parity bits of the rows and those of the columns.`
							]
						: [])
				]
			};
		},

		'parity-check'(rng, difficulty) {
			const [rows, columns] = blockSizes[difficulty];
			const sent = addParity(randomBlock(rng, rows, columns));
			const hard = difficulty === 'hard';
			const errors = pick(rng, hard ? ([0, 1, 1, 2, 2, 4] as const) : ([0, 1, 1, 1, 1] as const));
			const received = damageBlock(rng, sent, errors);
			const failing = failingParities(received);
			const list = (name: string, numbers: readonly number[]) =>
				numbers.length ? `${name} ${numbers.join(' and ')}` : `no ${name.toLowerCase()}`;
			const fields: Field[] = hard
				? [
						{
							id: 'rows',
							label: 'How many rows have the wrong parity?',
							format: smallNumber,
							answer: String(failing.rows.length)
						},
						{
							id: 'columns',
							label: 'How many columns have the wrong parity?',
							format: smallNumber,
							answer: String(failing.columns.length)
						},
						{
							id: 'conclusion',
							label: 'What follows for the receiver?',
							format: choice(conclusions),
							answer: conclusions[[0, 1, 2, 2, 0][errors]]
						}
					]
				: [
						{
							id: 'row',
							label: 'Row of the wrong bit (0 if there is none)',
							german: 'Zeile',
							format: smallNumber,
							answer: String(failing.rows[0] ?? 0)
						},
						{
							id: 'column',
							label: 'Column of the wrong bit (0 if there is none)',
							german: 'Spalte',
							format: smallNumber,
							answer: String(failing.columns[0] ?? 0)
						}
					];
			return {
				question: hard
					? 'This block with two-dimensional even parity arrives over a bad line, which may have flipped several bits. What does the receiver notice?'
					: `This block with two-dimensional even parity arrives. At most one bit was flipped. Where? The parity bits are row ${rows + 1} and column ${columns + 1}.`,
				givenTables: [
					{
						head: ['', ...columnNames(columns + 1)],
						rows: received.map((row, index) => [`Row ${index + 1}`, ...row.map(String)])
					}
				],
				fields,
				explanation: [
					`An odd number of ones means that the parity is wrong. This applies to ${list('Row', failing.rows).replace('R', 'r')} and ${list('Column', failing.columns).replace('C', 'c')}.`,
					[
						'Everything is even, so no error is noticed.',
						'The wrong bit is where the wrong row and the wrong column meet. Flipping it back corrects the error.',
						'Two wrong bits in the same row make its parity right again. Only the columns show that something is wrong, so the bits can’t be located.',
						'',
						'Four bits were flipped, at the corners of a rectangle. Every row and column has two of them, so nothing is noticed.'
					][errors]
				]
			};
		},

		distance(rng, difficulty) {
			const [count, length, atLeast] = { easy: [2, 6, 1], medium: [3, 8, 2], hard: [4, 10, 3] }[
				difficulty
			];
			const words = randomCode(rng, count, length, atLeast);
			const minimum = minimumDistance(words);
			const correctable = Math.floor((minimum - 1) / 2);
			return {
				question:
					'A code consists of only these codewords. What is its Hamming distance (Hamming-Distanz), and how many wrong bits per word can be handled for certain?',
				given: words,
				fields: [
					{
						id: 'distance',
						label: 'Hamming distance of the code',
						german: 'Minimale Hamming-Distanz',
						format: smallNumber,
						answer: String(minimum)
					},
					{
						id: 'detect',
						label: 'Wrong bits that are always detected',
						german: 'Sicher erkennbare Bitfehler',
						format: smallNumber,
						answer: String(minimum - 1),
						diagnose: (wrong) =>
							wrong === String(minimum)
								? 'This many errors can turn one codeword into another one.'
								: undefined
					},
					...(difficulty === 'easy'
						? []
						: [
								{
									id: 'correct',
									label: 'Wrong bits that can always be corrected',
									german: 'Sicher korrigierbare Bitfehler',
									format: smallNumber,
									answer: String(correctable)
								}
							])
				],
				explanation: [
					...words.flatMap((word, index) =>
						words
							.slice(index + 1)
							.map((other) => `${word} and ${other} differ in ${distance(word, other)} bits.`)
					),
					`The smallest of these distances counts: d = ${minimum}.`,
					`Up to d − 1 = ${minimum - 1} wrong bits never lead to another codeword, so they are detected.`,
					...(difficulty === 'easy'
						? []
						: [
								`To correct a word, it has to stay closer to the original than to any other codeword: (d − 1) / 2, rounded down, is ${correctable}.`
							])
				]
			};
		},

		...quizGenerators<'limits'>({
			limits: {
				easy: [
					{
						text: 'A word is protected by a single parity bit. Which errors are always noticed?',
						answer: 'An odd number of flipped bits',
						wrong: [
							'An even number of flipped bits',
							'Any number of flipped bits',
							'Only flips of the parity bit itself'
						],
						why: 'Two flipped bits cancel each other out, as the number of ones stays even.'
					},
					{
						text: 'What does every method of error detection (Fehlererkennung) have in common?',
						answer: 'It sends more bits than the data needs',
						wrong: [
							'It sends all of the data twice',
							'It needs an answer from the receiver',
							'It can repair a single wrong bit'
						],
						why: 'This is redundancy (Redundanz). Only some of the possible words are valid, so most errors lead to an invalid one.'
					},
					{
						text: 'What can a receiver do with two-dimensional parity (Kreuzparität)?',
						correct: ['Detect a single wrong bit', 'Locate and correct a single wrong bit'],
						wrong: ['Correct any two wrong bits', 'Find out who damaged the data'],
						why: 'The wrong row and the wrong column meet at the wrong bit. With two wrong bits, there are several possible places.'
					}
				],
				medium: [
					{
						text: 'What is the difference between ARQ and FEC?',
						answer: 'ARQ repeats damaged data, FEC repairs it at the receiver',
						wrong: [
							'ARQ repairs damaged data at the receiver, FEC repeats it',
							'ARQ is used for wires only, FEC for radio links only',
							'ARQ needs no extra bits at all, FEC sends everything twice'
						],
						why: 'Automatic repeat request needs feedback and time. Forward error correction (Vorwärtsfehlerkorrektur) needs more redundancy, but no way back.'
					},
					{
						text: 'How do a sender and a receiver that use CRC know the generator?',
						answer: 'It is fixed in advance by a standard',
						wrong: [
							'The sender puts it in front of every frame',
							'The receiver calculates it from the remainder',
							'It results from the length of the data'
						],
						why: 'It isn’t secret. CRC only protects against random errors, not against attackers.'
					},
					{
						text: 'Which statements about calculating a CRC are true?',
						correct: [
							'Adding and subtracting are the same as XOR',
							'A generator of degree r leads to r check bits',
							'There are no carries between the positions'
						],
						wrong: [
							'The sender appends the quotient to the data',
							'The receiver expects a remainder of ones only'
						],
						why: 'Only the remainder is sent along. With it, the whole word can be divided by the generator, so the receiver expects a remainder of 0.'
					},
					{
						text: 'What does it mean that the check bits of a code are separate from the data (separierbarer Code)?',
						answer: 'The data stays unchanged, followed by the check bits',
						wrong: [
							'The check bits are sent over a connection of their own',
							'The check bits are spread between the data bits',
							'The data can only be read after a division'
						],
						why: 'A CRC works like this, and so does a parity bit at the end. The classic Hamming code puts its parity bits in between, at the powers of two.'
					}
				],
				hard: [
					{
						text: 'What does it mean for a CRC if its generator contains the factor (x + 1)?',
						answer: 'Every odd number of wrong bits is detected',
						wrong: [
							'Every even number of wrong bits is detected',
							'Every single wrong bit can be corrected',
							'The remainder gets one bit shorter'
						],
						why: 'All multiples of x + 1 have an even number of ones. An error with an odd number of ones is never a multiple, so it always leaves a remainder.'
					},
					(rng) => {
						const r = pick(rng, [8, 10, 24, 32]);
						return {
							text: `A suitable CRC generator has the degree ${r}. Which errors does it detect for certain?`,
							correct: [`Bursts of ${r - 3} bits`, `Bursts of ${r} bits`],
							wrong: [`All bursts of ${r + 4} bits`, 'Any error, however long it is'],
							why: `Bursts (Bündelfehler) of up to ${r} bits are always detected. Longer ones are missed in about one of 2^${r} cases.`
						};
					},
					{
						text: 'A code with a Hamming distance of 3 corrects single errors. What happens if two bits of a word are wrong?',
						answer: 'It may be “corrected” to a wrong codeword',
						wrong: [
							'Both bits are always corrected',
							'It always equals another codeword',
							'Only the first of the two is corrected'
						],
						why: 'The word can now be closer to another codeword than to the original. If the code only detected errors, it would notice two of them.'
					},
					{
						text: 'Which codes have a Hamming distance of at least 2?',
						correct: [
							'7 data bits with an even parity bit',
							'Every bit is sent twice',
							'Every bit is sent three times'
						],
						wrong: ['All words with 8 bits', '7 data bits with a fixed 0 behind them'],
						why: 'A fixed bit adds nothing: neighboring words still differ in one bit. Sending each bit twice leads to distance 2, three times to distance 3.'
					}
				]
			}
		})
	}
};
