import {
	int,
	pick,
	type AnswerFormat,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { bit, bits, wholeNumber } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { count, nextMatch, shiftLeft, shiftRight } from './machines';

type Kind = 'shift' | 'detector' | 'counter' | 'machines';

const word = (width: number): AnswerFormat => ({ ...bits, width });
const small: AnswerFormat = { ...wholeNumber, width: 1 };

const randomWord = (rng: Rng, length: number) =>
	Array.from({ length }, () => int(rng, 0, 1)).join('');

/** With four bits, two well-known ones are left out. */
const patterns = {
	easy: ['110', '101', '010', '001'],
	medium: ['1001', '1010', '0110', '0010', '1100'],
	hard: ['11011', '10010', '01011', '10110', '00100']
};

const modes = ['SISO', 'SIPO', 'PISO', 'PIPO'] as const;

export const stateMachinesTrainer: TrainerDefinition<Kind, never> = {
	slug: 'state-machines',
	kinds: {
		shift: 'Shift registers',
		detector: 'Detect a bit pattern',
		counter: 'Counters',
		machines: 'Moore, Mealy and registers'
	},
	difficulties: {
		easy: 'One direction, short patterns',
		medium: 'Load, pause, longer patterns',
		hard: 'All inputs at once, overlapping patterns'
	},
	targetSeconds: { shift: 40, detector: 50, counter: 35, machines: 25 },
	generators: {
		shift(rng, difficulty) {
			const width = difficulty === 'easy' ? 5 : 6;
			let register = randomWord(rng, width);
			const start = register;
			const rows = Array.from({ length: 5 }, (_, index) => {
				const input = String(int(rng, 0, 1));
				const load = difficulty === 'medium' && (index === 0 || (index === 3 && rng() < 0.4));
				const left = difficulty === 'hard' && rng() < 0.5;
				const data = load ? randomWord(rng, width) : '';
				const output = left ? register[0] : register.at(-1)!;
				register = load ? data : left ? shiftLeft(register, input) : shiftRight(register, input);
				return { input: difficulty === 'medium' ? '0' : input, load, left, data, output, register };
			});
			if (difficulty === 'medium') {
				// Nothing but zeros is shifted in.
				register = start;
				for (const row of rows) {
					row.output = register.at(-1)!;
					register = row.load ? row.data : shiftRight(register, '0');
					row.register = register;
				}
			}
			return {
				question: {
					easy: `A shift register (Schieberegister) with ${width} bits contains ${start}. With every clock edge, it shifts to the right, and the serial input (SI) enters on the left. What does it contain after each edge?`,
					medium: `A register with ${width} bits contains ${start}. If LOAD is 1 at a clock edge, it takes over the parallel data. If not, it shifts to the right and fills up with 0. The serial output SO is always its rightmost bit. What does it contain after each edge, and what is SO then?`,
					hard: `A shift register with ${width} bits contains ${start}. At each clock edge, DIR decides: with 0, it shifts to the right, and with 1 to the left. SI enters at the end that becomes free. What does it contain after each edge?`
				}[difficulty],
				tables: [
					{
						head: {
							easy: ['Edge', 'SI', 'Content'],
							medium: ['Edge', 'LOAD', 'Data', 'Content', 'SO'],
							hard: ['Edge', 'DIR', 'SI', 'Content']
						}[difficulty],
						rows: rows.map(({ input, load, left, data, register }, index) => {
							const field = {
								id: `content-${index}`,
								label: `Content after edge ${index + 1}`,
								format: word(width),
								answer: register
							};
							const edge = String(index + 1);
							if (difficulty === 'easy') return [edge, input, field];
							if (difficulty === 'hard') return [edge, left ? '1' : '0', input, field];
							return [
								edge,
								load ? '1' : '0',
								data || '–',
								field,
								{
									id: `output-${index}`,
									label: `SO after edge ${index + 1}`,
									format: bit,
									answer: register.at(-1)!
								}
							];
						})
					}
				],
				explanation: [
					'All flip-flops share a clock, so every one of them takes over the old value of its neighbor at the same time.',
					...(difficulty === 'medium'
						? [
								'Loading replaces the whole content at once. Afterwards, the bits leave the register one by one, which is parallel in, serial out (PISO).'
							]
						: []),
					...(difficulty === 'hard'
						? ['Shifting to the left doubles a binary number, shifting to the right halves it.']
						: []),
					`The contents: ${[start, ...rows.map(({ register }) => register)].join(' → ')}.`
				]
			};
		},

		detector(rng, difficulty) {
			const pattern = pick(rng, patterns[difficulty]);
			const length = { easy: 7, medium: 8, hard: 10 }[difficulty];
			const run = (input: string) => {
				let state = 0;
				return [...input].map((value) => (state = nextMatch(pattern, state, value)));
			};
			let input: string;
			let states: number[];
			// At least one match, and on hard two that may overlap.
			do {
				input = randomWord(rng, length);
				states = run(input);
			} while (
				states.filter((state) => state === pattern.length).length < (difficulty === 'hard' ? 2 : 1)
			);
			return {
				question: `A Moore machine (Moore-Automat) reads one bit per clock edge and outputs 1 whenever the last bits were ${pattern}. Matches may overlap. Its state is the number of bits of the pattern that the last bits already match. Which states does it go through, starting from 0?`,
				tables: [
					{
						head: ['Edge', 'Bit', 'State', 'Output'],
						rows: [...input].map((value, index) => [
							String(index + 1),
							value,
							{
								id: `state-${index}`,
								label: `State after edge ${index + 1}`,
								format: small,
								answer: String(states[index])
							},
							{
								id: `output-${index}`,
								label: `Output after edge ${index + 1}`,
								format: bit,
								answer: states[index] === pattern.length ? '1' : '0'
							}
						])
					}
				],
				explanation: [
					'If the bit fits, the state rises by 1. If not, the machine doesn’t always return to 0: it goes to the longest beginning of the pattern that the last bits end with.',
					`From each state, with 0 / with 1: ${Array.from(
						{ length: pattern.length + 1 },
						(_, state) =>
							`${state} → ${nextMatch(pattern, state, '0')} / ${nextMatch(pattern, state, '1')}`
					).join(', ')}.`,
					`The output only depends on the state, so it is 1 exactly in state ${pattern.length}.`
				]
			};
		},

		counter(rng, difficulty) {
			// Not a power of two, so that the end isn’t obvious.
			const max = pick(rng, [4, 5, 6]);
			const wraps = difficulty !== 'hard';
			const start = pick(rng, [0, 1, max - 1, max]);
			const towardsEnd = start > max / 2 ? 0 : 1;
			let value = start;
			const rows = Array.from({ length: 7 }, (_, index) => {
				const inputs = {
					enable: difficulty === 'easy' || rng() < 0.8 ? 1 : 0,
					down: difficulty === 'easy' ? 0 : index < 3 ? towardsEnd : rng() < 0.5 ? 1 : 0,
					reset: difficulty === 'hard' && index > 2 && rng() < 0.2 ? 1 : 0
				};
				const before = value;
				value = count(value, inputs, max, wraps);
				return { ...inputs, before, value };
			});
			return {
				question: `A synchronous counter counts from 0 to ${max}${
					wraps
						? difficulty === 'easy'
							? ' and then starts again at 0'
							: ' and continues at the other end'
						: ' and stops at both ends'
				}. It contains ${start}.${
					difficulty === 'easy'
						? ''
						: ' It only counts if EN is 1, upwards with DN = 0 and downwards with DN = 1.'
				}${difficulty === 'hard' ? ' RST is a synchronous reset.' : ''} What does it contain after each clock edge?`,
				tables: [
					{
						head: [
							'Edge',
							...(difficulty === 'easy' ? [] : ['EN', 'DN']),
							...(difficulty === 'hard' ? ['RST'] : []),
							'Value',
							'Binary'
						],
						rows: rows.map(({ enable, down, reset, value }, index) => [
							String(index + 1),
							...(difficulty === 'easy' ? [] : [String(enable), String(down)]),
							...(difficulty === 'hard' ? [String(reset)] : []),
							{
								id: `value-${index}`,
								label: `Value after edge ${index + 1}`,
								format: small,
								answer: String(value)
							},
							{
								id: `binary-${index}`,
								label: `Binary after edge ${index + 1}`,
								format: word(3),
								answer: value.toString(2).padStart(3, '0')
							}
						])
					}
				],
				explanation: [
					`The counter needs 3 flip-flops, as ${max + 1} states don’t fit into 2 bits.`,
					`${rows
						.map(({ enable, reset, before, value }, index) =>
							reset
								? `${index + 1}: reset`
								: !enable
									? `${index + 1}: stays ${value}`
									: before === value
										? `${index + 1}: already at the end, stays ${value}`
										: `${index + 1}: ${before} → ${value}`
						)
						.join('; ')}.`
				]
			};
		},

		...quizGenerators<'machines'>({
			machines: {
				easy: [
					...classify('Which kind of shift register is it?', modes, [
						{
							text: 'A sensor sends 8 bits over a single line. Afterwards, all of them are needed at the same time.',
							answer: 'SIPO',
							why: 'Serial in, parallel out: the bits arrive one after the other and are read together.'
						},
						{
							text: 'All bits are stored at once and read at once, like in an ordinary register.',
							answer: 'PIPO',
							why: 'Parallel in, parallel out: nothing has to be shifted.'
						}
					]),
					{
						text: 'What does a finite state machine (endlicher Automat) consist of?',
						correct: ['States', 'Transitions (Übergänge)', 'A start state'],
						wrong: ['An unlimited memory', 'A processor'],
						why: 'In a circuit, flip-flops store the state, and gates calculate the next state and the output.'
					}
				],
				medium: [
					{
						text: 'What does the output of a Moore machine depend on?',
						answer: 'Only on the state',
						wrong: [
							'Only on the current input',
							'On the state and the current input',
							'On all the earlier outputs'
						],
						why: 'With a Mealy machine, it depends on the current input as well.'
					},
					{
						text: 'Which statements apply to Mealy machines, compared with Moore machines?',
						correct: ['They often need fewer states', 'They can react to an input at once'],
						wrong: [
							'Their output only changes at clock edges',
							'They can recognize patterns of any length'
						],
						why: 'In return, short disturbances at the input get to the output. The output of a Moore machine is stable for a whole cycle.'
					},
					(rng) => {
						const states = pick(rng, [5, 6, 9, 11, 12, 17, 20, 24]);
						const needed = Math.ceil(Math.log2(states));
						return {
							text: `How many flip-flops does a machine with ${states} states need at least?`,
							answer: String(needed),
							wrong: [String(needed - 1), String(needed + 1), String(states)],
							why: `2^${needed - 1} = ${2 ** (needed - 1)} are too few, 2^${needed} = ${2 ** needed} are enough.`
						};
					},
					{
						text: 'A byte has to be sent over a single line. Which shift register suits the sender?',
						answer: 'PISO',
						wrong: ['SIPO', 'SISO', 'PIPO'],
						why: 'The byte is loaded in parallel and leaves the register bit by bit. The receiver uses a SIPO register.'
					}
				],
				hard: [
					{
						text: 'A machine that detects one fixed pattern should get the pattern as an input instead. Why is this difficult?',
						answer: 'Where it continues after a wrong bit depends on the pattern',
						wrong: [
							'The number of states isn’t known before the first bit',
							'A state machine can’t have more than one input',
							'Each bit of the pattern needs a clock of its own'
						],
						why: 'After a mismatch, part of the pattern may already have been seen again. How much differs for every pattern, so all transitions would have to change.'
					},
					{
						text: 'How can a circuit search for a pattern that is given at its inputs, without a machine for each one?',
						answer: 'Store the last bits in a shift register and compare them',
						wrong: [
							'Store the pattern in a counter and count down the bits',
							'Store all the bits and compare them after the last one',
							'Store the number of ones and compare it with the pattern'
						],
						why: 'One XNOR gate per position compares the bits, and an AND gate combines the results. Overlapping matches are found automatically.'
					},
					{
						text: 'A detector made of a shift register has just been reset to zeros. What has to be considered?',
						correct: [
							'A pattern that begins with zeros can be reported too early',
							'A counter or extra bits can mark how many bits are valid'
						],
						wrong: ['The first match is always missed', 'The pattern has to be entered in reverse'],
						why: 'The zeros of the reset look like input that was already read.'
					},
					{
						text: 'A JK flip-flop holds the lowest bit of a counter that counts up with every edge. What are J and K?',
						answer: 'Both are 1',
						wrong: ['Both are 0', 'J is 1, K is 0', 'J is 0, K is 1'],
						why: 'The lowest bit changes every time, so it has to toggle. The next bit toggles only if the lowest one is 1.'
					},
					{
						text: 'The pattern changes while a state machine is in the middle of it. What goes wrong?',
						answer: 'Its state refers to bits that matched the old pattern',
						wrong: [
							'Its flip-flops lose all their values at the change',
							'Its clock has to be stopped until the change is done',
							'Its start state doesn’t exist for the new pattern'
						],
						why: 'It doesn’t remember the bits themselves, only how many of them matched. So it can miss a match or report a wrong one.'
					}
				]
			}
		})
	}
};
