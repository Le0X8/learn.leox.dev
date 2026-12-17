import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Field,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { wholeNumber } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import type { WaveformFigure } from '#lib/trainer/waveform.js';
import { and, delayed, level, or, resolve, type Value } from './std-logic';

type Kind = 'drivers' | 'delays' | 'values';

const valueFormat: AnswerFormat = {
	control: 'text',
	help: 'Enter one of the values U, X, 0, 1, Z, W, L, H or - in every field.',
	width: 1,
	normalize: (input) => (/^\s*[ux01zwlh-]\s*$/i.test(input) ? input.trim().toUpperCase() : null)
};

const names = {
	U: 'uninitialized',
	X: 'strong conflict',
	'0': 'strong 0',
	'1': 'strong 1',
	Z: 'disconnected',
	W: 'weak conflict',
	L: 'weak 0',
	H: 'weak 1',
	'-': 'don’t care'
} as const;

/** Common first examples. */
const trivial = ['0Z', '01'];

const meanings = ['`Z`', '`U`', '`X`', '`H`', '`-`'] as const;

export const signalValuesTrainer: TrainerDefinition<Kind, WaveformFigure> = {
	slug: 'signal-values',
	kinds: {
		drivers: 'Combine signal values',
		delays: 'Transport and inertial delay',
		values: 'Meaning of the values'
	},
	difficulties: {
		easy: 'Two drivers, a single pulse, basic ideas',
		medium: 'Operators, several pulses',
		hard: 'Three drivers, limits for pulses, special cases'
	},
	targetSeconds: { drivers: 45, delays: 35, values: 20 },
	generators: {
		drivers(rng, difficulty) {
			const count = difficulty === 'hard' ? 3 : 2;
			const pool: Value[] = ['0', '1', 'L', 'H', 'X', 'W', 'Z'];
			if (difficulty === 'hard') pool.push('U');
			const rows: Value[][] = [];
			while (rows.length < 4) {
				const row = shuffle(rng, pool).slice(0, count);
				const key = row.toSorted().join('');
				if (trivial.includes(key)) continue;
				if (!rows.some((other) => other.toSorted().join('') === key)) rows.push(row);
			}
			const field = (index: number, name: string, label: string, answer: string): Field => ({
				id: `${name}-${index}`,
				label: `${label}, row ${index + 1}`,
				format: valueFormat,
				answer
			});
			const operators = difficulty !== 'easy';
			return {
				question: `Signals of the type \`std_logic\` have these values. What is the result if ${count === 2 ? 'both' : 'all three'} drive the same line${operators ? ', and what do the operators return for a and b' : ''}?`,
				tables: [
					{
						head: [
							...['a', 'b', 'c'].slice(0, count),
							'Same line',
							...(operators ? ['a and b'] : []),
							...(difficulty === 'hard' ? ['a or b'] : [])
						],
						rows: rows.map((row, index) => [
							...row,
							field(index, 'line', 'Same line', resolve(row)),
							...(operators ? [field(index, 'and', 'a and b', and(row[0], row[1]))] : []),
							...(difficulty === 'hard' ? [field(index, 'or', 'a or b', or(row[0], row[1]))] : [])
						])
					}
				],
				explanation: [
					'On the same line, the stronger value wins: 0, 1 and X are strong, L, H and W are weak, and Z is no driver at all. Different values of the same strength are a conflict: X if they are strong, W if they are weak.',
					...(difficulty === 'hard' ? ['U always wins, as nobody has set this signal yet.'] : []),
					...rows.map(
						(row, index) =>
							`Row ${index + 1}: ${row.map((value) => `${value} (${names[value]})`).join(', ')} → ${resolve(row)}.`
					),
					...(operators
						? [
								'Operators ignore the strength: L counts as 0 and H as 1. A 0 decides AND alone, and a 1 decides OR alone, whatever the other value is.',
								`The levels of a and b: ${rows.map(([a, b]) => `${level(a)} and ${level(b)}`).join('; ')}. X stands for everything without a clear level.`
							]
						: [])
				]
			};
		},

		delays(rng, difficulty) {
			const delay = pick(rng, [6, 8, 9, 11, 12, 14]);
			const count = { easy: 1, medium: 3, hard: 4 }[difficulty];
			const reject = {
				easy: 0,
				medium: delay,
				hard: pick(
					rng,
					[4, 5, 7].filter((value) => value < delay)
				)
			}[difficulty];
			// Some are too short. The gaps are always long enough.
			const short = shuffle(
				rng,
				Array.from({ length: count }, (_, index) => reject > 0 && index < count - int(rng, 1, 2))
			);
			const pulses: { start: number; end: number }[] = [];
			let time = int(rng, 3, 9);
			for (const isShort of short) {
				const length = isShort ? int(rng, 2, reject - 1) : reject + int(rng, 2, 8);
				pulses.push({ start: time, end: time + length });
				time += length + delay + int(rng, 2, 7);
			}
			const passed = delayed(pulses, delay, reject);
			const statement = {
				easy: `y <= transport a after ${delay} ns;`,
				medium: `y <= a after ${delay} ns;`,
				hard: `y <= reject ${reject} ns inertial a after ${delay} ns;`
			}[difficulty];
			const end = Math.ceil((pulses.at(-1)!.end + 3) / 10) * 10;
			const levels = Array.from({ length: end }, (_, slot) =>
				pulses.some(({ start, end }) => slot >= start && slot < end) ? '1' : '0'
			).join('');
			const fields: Field[] = [];
			if (difficulty !== 'easy')
				fields.push({
					id: 'count',
					label: 'Number of pulses of y',
					format: wholeNumber,
					answer: String(passed.length),
					diagnose: (wrong) =>
						wrong === String(count) ? 'Pulses that are too short don’t get through.' : undefined
				});
			fields.push(
				{
					id: 'rise',
					label: 'First time y becomes 1, in ns',
					format: wholeNumber,
					answer: String(passed[0].start)
				},
				{
					id: 'fall',
					label: 'Last time y becomes 0, in ns',
					format: wholeNumber,
					answer: String(passed.at(-1)!.end)
				}
			);
			return {
				question: 'The signal a has these pulses (Impulse). What does y look like?',
				code: statement,
				givenTables: [
					{
						head: ['Pulse', 'From', 'To'],
						rows: pulses.map(({ start, end }, index) => [
							String(index + 1),
							`${start} ns`,
							`${end} ns`
						])
					}
				],
				figure: { signals: [{ name: 'a', levels }], step: 1, labels: 10 },
				fields,
				explanation: [
					{
						easy: 'A transport delay (Transportverzögerung) passes on everything, like a wire. Every edge is only late.',
						medium: `Without further information, VHDL uses the inertial delay (Trägheitsverzögerung): like a real gate, it ignores pulses that are shorter than the delay of ${delay} ns.`,
						hard: `With \`reject\`, the limit differs from the delay: pulses shorter than ${reject} ns are ignored, all others arrive ${delay} ns later.`
					}[difficulty],
					...pulses.map(({ start, end }, index) =>
						end - start >= reject
							? `Pulse ${index + 1} lasts ${end - start} ns: y is 1 from ${start} + ${delay} = ${start + delay} to ${end} + ${delay} = ${end + delay} ns.`
							: `Pulse ${index + 1} only lasts ${end - start} ns and disappears.`
					)
				]
			};
		},

		...quizGenerators<'values'>({
			values: {
				easy: [
					...classify('Which value of `std_logic` fits?', meanings, [
						{
							text: 'The output of a driver is switched off.',
							answer: '`Z`',
							why: 'This is the high impedance state (hochohmig). Others can use the line in the meantime.'
						},
						{
							text: 'Nobody has assigned anything to the signal since the simulation started.',
							answer: '`U`',
							why: 'U stands for uninitialized. If it shows up in the waveform, a driver or a connection is often missing.'
						}
					]),
					{
						text: 'Which values stand for a logical one?',
						correct: ['`1`', '`H`'],
						wrong: ['`X`', '`Z`', '`W`'],
						why: 'H is a weak one, for example behind a resistor. X and W say that the level is unclear.'
					}
				],
				medium: [
					...classify('Which value of `std_logic` fits?', meanings, [
						{
							text: 'A resistor pulls an unused line up to the supply voltage.',
							answer: '`H`',
							why: 'A pull-up resistor only drives the line weakly, so that any strong value can override it.'
						},
						{
							text: 'Two outputs are connected by mistake, one drives 0 and the other one 1.',
							answer: '`X`',
							why: 'This is a short circuit (Kurzschluss). The simulator can’t say which level wins.'
						}
					]),
					{
						text: 'Why do simulations take delays into account?',
						correct: [
							'Real gates need time to switch',
							'Short wrong values at outputs become visible'
						],
						wrong: ['The simulation finishes sooner', 'Delays make a circuit correct'],
						why: 'Such short wrong values (Hazards) arise if signals take paths of different lengths. Delays also limit the clock rate.'
					},
					{
						text: 'What does the package `std_logic_1164` contain?',
						answer: 'Types for signals, with their operators and a resolution function',
						wrong: [
							'Ready-made circuits such as adders, multiplexers and registers',
							'The commands for compiling and running a simulation',
							'A list of all chips that can be programmed with VHDL'
						],
						why: 'The resolution function decides which value a signal with several drivers has. Without `use`, the type `std_logic` is unknown.'
					}
				],
				hard: [
					{
						text: 'What is the don’t care value `-` useful for?',
						answer: 'Synthesis may choose the output that needs fewer gates',
						wrong: [
							'The simulator tries out both levels and reports errors',
							'The signal keeps the value it had before',
							'The output is disconnected while nobody needs it'
						],
						why: 'It marks outputs for inputs that never occur. Two-level minimization can then use them as 0 or 1.'
					},
					{
						text: 'A bus has several possible senders. How do they avoid conflicts?',
						answer: 'All of them drive `Z`, except for the one that is sending',
						wrong: [
							'All of them drive `0`, except for the one that is sending',
							'Each of them waits until the bus shows the value `X`',
							'The sender drives `H`, which is stronger than all others'
						],
						why: 'Z loses against everything, so the value of the only active sender remains (Tri-State-Bus).'
					},
					{
						text: 'Which statements about the two kinds of delay are true?',
						correct: [
							'Transport delay passes on pulses of any length',
							'Inertial delay is the default in VHDL'
						],
						wrong: [
							'Inertial delay makes pulses longer',
							'Transport delay describes the inertia of a gate'
						],
						why: 'Transport delay suits wires. A gate has to charge its output first, so very short pulses have no effect, which is what inertial delay models.'
					},
					{
						text: 'Is `X and 0` unknown as well?',
						answer: 'No, it is 0, as the other input doesn’t matter then',
						wrong: [
							'Yes, every operation with an unknown input is unknown',
							'No, it is 1, as unknown values count as a one',
							'Yes, unless both of the inputs are weak'
						],
						why: 'A 0 determines the output of an AND gate alone. Likewise, `X or 1` is 1.'
					}
				]
			}
		})
	}
};
