import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { bit, bits, wholeNumber } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

type Kind = 'gates' | 'select' | 'encode' | 'components';

const operators = {
	and: (a: number, b: number) => a & b,
	or: (a: number, b: number) => a | b,
	nand: (a: number, b: number) => 1 - (a & b),
	nor: (a: number, b: number) => 1 - (a | b),
	xor: (a: number, b: number) => a ^ b,
	xnor: (a: number, b: number) => 1 - (a ^ b)
};
type Operator = keyof typeof operators;
const operatorNames = Object.keys(operators) as Operator[];

const toBits = (value: number, width: number) => value.toString(2).padStart(width, '0');

const word = (width: number): AnswerFormat => ({ ...bits, width });

/** Index of the highest (or lowest) bit that is 1, with bit 0 on the right. */
export function priority(inputs: string, lowest = false): number | undefined {
	const index = lowest ? inputs.lastIndexOf('1') : inputs.indexOf('1');
	return index < 0 ? undefined : inputs.length - 1 - index;
}

/** Three operators for a circuit with four inputs, but never the most common example of all. */
function threeOperators(rng: Rng): [Operator, Operator, Operator] {
	for (;;) {
		const chosen: [Operator, Operator, Operator] = [
			pick(rng, operatorNames),
			pick(rng, operatorNames),
			pick(rng, operatorNames)
		];
		if (chosen.join() !== 'or,or,and' && chosen[0] !== chosen[2]) return chosen;
	}
}

const parts = [
	'Multiplexer',
	'Demultiplexer',
	'Encoder (Kodierer)',
	'Decoder (Dekodierer)'
] as const;

export const logicCircuitsTrainer: TrainerDefinition<Kind, never> = {
	slug: 'logic-circuits',
	kinds: {
		gates: 'Evaluate gates in VHDL',
		select: 'Multiplexers and demultiplexers',
		encode: 'Encoders and decoders',
		components: 'What each circuit does'
	},
	difficulties: {
		easy: 'Two inputs, small circuits',
		medium: 'Three inputs, the reverse direction',
		hard: 'Four inputs, larger circuits from small ones'
	},
	targetSeconds: { gates: 35, select: 35, encode: 35, components: 20 },
	generators: {
		gates(rng, difficulty) {
			const count = { easy: 2, medium: 3, hard: 4 }[difficulty];
			const inputs = ['p', 'q', 'r', 's'].slice(0, count);
			const [first, second, last] = threeOperators(rng);
			const invert = difficulty === 'easy';
			const lines = {
				easy: ['m <= p ' + first + ' q;', 'y <= not m;'],
				medium: [`m <= p ${first} q;`, `y <= m ${last} r;`],
				hard: [`m <= p ${first} q;`, `n <= r ${second} s;`, `y <= m ${last} n;`]
			}[difficulty];
			const evaluate = (row: readonly number[]) => {
				const m = operators[first](row[0], row[1]);
				const n = difficulty === 'hard' ? operators[second](row[2], row[3]) : row[2];
				return { m, n, y: invert ? 1 - m : operators[last](m, n) };
			};
			const all = Array.from({ length: 2 ** count }, (_, value) =>
				[...toBits(value, count)].map(Number)
			);
			// All rows on easy and medium, and half of them on hard.
			const rows = difficulty === 'hard' ? shuffle(rng, all).slice(0, 8) : all;
			return {
				question:
					'This is the body of an architecture. Which value does the output y have for these inputs?',
				// In any order, as the assignments are concurrent.
				code: shuffle(rng, lines).join('\n'),
				tables: [
					{
						head: [...inputs, 'y'],
						rows: rows.map((row) => [
							...row.map(String),
							{
								id: `y-${row.join('')}`,
								label: `y for ${row.join('')}`,
								format: bit,
								answer: String(evaluate(row).y)
							}
						])
					}
				],
				explanation: [
					'Assignments outside of a process are concurrent (nebenläufig), so their order doesn’t matter. Only the connections count.',
					...(difficulty === 'hard'
						? [
								`m, n and y for each row: ${rows
									.map((row) => {
										const { m, n, y } = evaluate(row);
										return `${row.join('')} → ${m} ${n} ${y}`;
									})
									.join(', ')}.`
							]
						: [
								`m and y for each row: ${rows
									.map((row) => `${row.join('')} → ${evaluate(row).m} ${evaluate(row).y}`)
									.join(', ')}.`
							]),
					'NAND, NOR and XNOR are the inverted versions of AND, OR and XOR. XOR is 1 if its inputs differ.'
				]
			};
		},

		select(rng, difficulty) {
			if (difficulty === 'hard') {
				// A large multiplexer from two stages of small ones.
				const [selects, small] = pick(rng, [
					[4, 2],
					[5, 2],
					[5, 3],
					[6, 3]
				]);
				const total = 2 ** selects;
				const inputs = 2 ** small;
				const index = int(rng, inputs, total - 1);
				return {
					question: `A ${total}:1 multiplexer consists of two stages. In the first one, ${inputs}:1 multiplexers share the lower ${small} select bits (Auswahlsignale). In the second one, a single multiplexer chooses between their outputs. The input I${index} should reach the output.`,
					fields: [
						{
							id: 'count',
							label: 'Multiplexers in the first stage',
							format: wholeNumber,
							answer: String(total / inputs)
						},
						{
							id: 'select',
							label: `Select bits S${selects - 1} … S0`,
							format: word(selects),
							answer: toBits(index, selects)
						},
						{
							id: 'mux',
							label: 'Number of its multiplexer in the first stage, counted from 0',
							format: wholeNumber,
							answer: String(Math.floor(index / inputs))
						},
						{
							id: 'input',
							label: 'Number of its input there, counted from 0',
							format: wholeNumber,
							answer: String(index % inputs)
						}
					],
					explanation: [
						`${total} inputs need ${total} / ${inputs} = ${total / inputs} multiplexers in the first stage.`,
						`${index} in binary is ${toBits(index, selects)}.`,
						`The lower ${small} bits ${toBits(index % inputs, small)} select input ${index % inputs} in every multiplexer of the first stage.`,
						`The upper bits ${toBits(Math.floor(index / inputs), selects - small)} select multiplexer ${Math.floor(index / inputs)} in the second one.`
					]
				};
			}
			if (difficulty === 'easy') {
				const width = 4;
				const values = shuffle(
					rng,
					Array.from({ length: 2 ** width }, (_, value) => toBits(value, width))
				).slice(0, 4);
				const order = shuffle(rng, [0, 1, 2, 3]);
				return {
					question: 'A 4:1 multiplexer has these values at its inputs. What is the output Y?',
					givenTables: [
						{
							head: ['Input', 'Value'],
							rows: values.map((value, index) => [`I${index}`, value]).reverse()
						}
					],
					tables: [
						{
							head: ['S1', 'S0', 'Y'],
							rows: order.map((index) => [
								...toBits(index, 2),
								{
									id: `y-${index}`,
									label: `Y for ${toBits(index, 2)}`,
									format: word(width),
									answer: values[index]
								}
							])
						}
					],
					explanation: [
						'The select bits are the number of the input in binary.',
						`${order.map((index) => `${toBits(index, 2)} = ${index}, so Y = I${index} = ${values[index]}`).join('; ')}.`
					]
				};
			}
			const outputs = 8;
			const steps = Array.from({ length: 4 }, () => ({
				index: int(rng, 0, outputs - 1),
				value: rng() < 0.75 ? 1 : 0
			}));
			return {
				question:
					'A 1:8 demultiplexer passes on its input D to one of the outputs Y7 to Y0. All others are 0. What are the outputs?',
				tables: [
					{
						head: ['S2 S1 S0', 'D', 'Y7 … Y0'],
						rows: steps.map(({ index, value }, step) => [
							toBits(index, 3),
							String(value),
							{
								id: `y-${step}`,
								label: `Outputs in row ${step + 1}`,
								format: word(outputs),
								answer: toBits(value << index, outputs),
								diagnose: (wrong) =>
									value && wrong === [...toBits(1 << index, outputs)].reverse().join('')
										? 'Y0 is on the right.'
										: undefined
							}
						])
					}
				],
				explanation: [
					...steps.map(({ index, value }, step) =>
						value
							? `Row ${step + 1}: ${toBits(index, 3)} is ${index}, so only Y${index} is 1.`
							: `Row ${step + 1}: D is 0, so every output is 0, also the selected Y${index}.`
					),
					'A demultiplexer whose input is always 1 is a decoder.'
				]
			};
		},

		encode(rng, difficulty) {
			if (difficulty === 'easy') {
				const codes = shuffle(rng, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 4);
				return {
					question: 'What are the outputs of a 3:8 decoder for these codes?',
					tables: [
						{
							head: ['I2 I1 I0', 'Y7 … Y0'],
							rows: codes.map((code) => [
								toBits(code, 3),
								{
									id: `code-${code}`,
									label: `Outputs for ${toBits(code, 3)}`,
									format: word(8),
									answer: toBits(1 << code, 8)
								}
							])
						}
					],
					explanation: [
						'Exactly one output is 1: the one with the number of the code. Y0 is on the right.',
						`${codes.map((code) => `${toBits(code, 3)} = ${code}`).join(', ')}.`
					]
				};
			}
			const hard = difficulty === 'hard';
			const size = hard ? 8 : 6;
			const width = 3;
			const lowest = hard && rng() < 0.5;
			// A different input wins in every row, and sometimes there is none in the last one.
			const rows = shuffle(
				rng,
				Array.from({ length: size }, (_, index) => index)
			)
				.slice(0, 4)
				.map((winner, index) =>
					index === 3 && rng() < 0.5
						? '0'.repeat(size)
						: Array.from({ length: size }, (_, column) => {
								const input = size - 1 - column;
								if (input === winner) return '1';
								const loses = lowest ? input > winner : input < winner;
								return loses && rng() < 0.5 ? '1' : '0';
							}).join('')
				);
			return {
				question: `A priority encoder (Prioritätskodierer) has ${size} inputs. The one with the ${lowest ? 'lowest' : 'highest'} number has priority. The output V (valid) says whether any input is 1. Otherwise, the code is ${'0'.repeat(width)}.`,
				tables: [
					{
						head: [`I${size - 1} … I0`, 'Y2 Y1 Y0', 'V'],
						rows: rows.map((inputs, index) => [
							inputs,
							{
								id: `code-${index}`,
								label: `Code in row ${index + 1}`,
								format: word(width),
								answer: toBits(priority(inputs, lowest) ?? 0, width)
							},
							{
								id: `valid-${index}`,
								label: `V in row ${index + 1}`,
								format: bit,
								answer: inputs.includes('1') ? '1' : '0'
							}
						])
					}
				],
				explanation: [
					...rows.map((inputs, index) => {
						const active = priority(inputs, lowest);
						return active === undefined
							? `Row ${index + 1}: no input is 1, so V is 0.`
							: `Row ${index + 1}: the ${lowest ? 'lowest' : 'highest'} input with a 1 is I${active}, which is ${toBits(active, width)} in binary. All others are ignored.`;
					}),
					'Without V, the code for input 0 and for no input at all would be the same.'
				]
			};
		},

		...quizGenerators<'components'>({
			components: {
				easy: [
					...classify('Which circuit is it?', parts, [
						{
							text: 'One of several inputs is passed on to a single output.',
							answer: 'Multiplexer',
							why: 'Select bits choose the input.'
						},
						{
							text: 'A binary number turns on exactly one of many outputs.',
							answer: 'Decoder (Dekodierer)',
							why: 'Memories use it to select a word with its address, for example.'
						}
					]),
					{
						text: 'What applies to combinational circuits (Schaltnetze)?',
						correct: [
							'Only the current inputs determine the outputs',
							'They contain no feedback loops'
						],
						wrong: ['They need a clock', 'They remember their last output'],
						why: 'Circuits with a memory are called sequential (Schaltwerke).'
					},
					{
						text: 'How many select bits does a 32:1 multiplexer have?',
						answer: '5',
						wrong: ['4', '6', '32'],
						why: '2^5 = 32, so 5 bits can name every input.'
					}
				],
				medium: [
					...classify('Which circuit is it?', parts, [
						{
							text: 'A processor should choose between the results of four units and write one of them into a register.',
							answer: 'Multiplexer',
							why: 'In processors, multiplexers are at all places where one of several values is needed.'
						},
						{
							text: 'Eight sensors have a line each. The number of the sensor that reports something is needed in binary.',
							answer: 'Encoder (Kodierer)',
							why: 'It turns the position of a 1 into a binary number.'
						}
					]),
					{
						text: 'Each input I has an AND gate of its own in a multiplexer. What are the other inputs of this gate connected to?',
						answer: 'The select bits, inverted where the number of I has a 0',
						wrong: [
							'The outputs of all the other AND gates of the circuit',
							'All the other inputs of the multiplexer, each one inverted',
							'The clock, so that only one input is active at a time'
						],
						why: 'So exactly one AND gate lets its input through, and an OR gate combines them all.'
					},
					{
						text: 'What can go wrong with a simple encoder without priorities?',
						correct: [
							'With two active inputs, the code of a third one may appear',
							'No active input looks like input 0'
						],
						wrong: ['Its outputs are never 0', 'It needs a clock to calculate the code'],
						why: 'Its OR gates simply combine the codes: inputs 1 and 4 result in 001 or 100 = 101, which is input 5.'
					}
				],
				hard: [
					{
						text: 'Two 8:1 multiplexers and some gates should form a 16:1 multiplexer. What is the fourth select bit for?',
						answer: 'It decides which of both outputs is passed on',
						wrong: [
							'It is connected to both as an additional input',
							'It replaces the lowest select bit of the second one',
							'It turns off the clock of the unused one'
						],
						why: 'Both get the same three lower bits. Two AND gates and an OR gate are enough to choose between the two results.'
					},
					{
						text: 'Which circuits can calculate any function of three variables?',
						correct: [
							'An 8:1 multiplexer with constant inputs',
							'A 3:8 decoder and an OR gate',
							'NAND gates alone'
						],
						wrong: ['AND and OR gates alone'],
						why: 'The multiplexer stores the truth table (Wahrheitstabelle), the decoder provides all minterms. Without any inversion, AND and OR are not complete.'
					},
					{
						text: 'The outputs of a combinational circuit briefly show wrong values after its inputs have changed. Why?',
						answer: 'The signals take paths with different delays',
						wrong: [
							'The circuit still remembers its previous outputs',
							'The clock of the circuit is too slow for it',
							'The truth table has rows without any result'
						],
						why: 'These are hazards or glitches. They are harmless if the results are only stored at the next clock edge.'
					}
				]
			}
		})
	}
};
