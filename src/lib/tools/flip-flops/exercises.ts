import { int, pick, shuffle, type Field, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { bit } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import type { WaveformFigure } from '#lib/trainer/waveform.js';
import { jkFlipFlop, outputOf, srLatch, type Storage } from './sequential';

type Kind = 'inputs' | 'waveform' | 'storage';

const names: Record<Storage, string> = {
	latch: 'Latch',
	rising: 'FF ↑',
	falling: 'FF ↓'
};

const parts = ['SR latch', 'D latch', 'D flip-flop', 'JK flip-flop'] as const;

export const flipFlopsTrainer: TrainerDefinition<Kind, WaveformFigure> = {
	slug: 'flip-flops',
	kinds: {
		inputs: 'Follow set, reset and toggle',
		waveform: 'Read a timing diagram',
		storage: 'Latches and flip-flops'
	},
	difficulties: {
		easy: 'SR latch, one flip-flop',
		medium: 'JK flip-flop, latch against flip-flop',
		hard: 'With a reset, both clock edges, inner structure'
	},
	targetSeconds: { inputs: 35, waveform: 50, storage: 20 },
	generators: {
		inputs(rng, difficulty) {
			const start = int(rng, 0, 1);
			const steps: number[][] = [];
			const states: { q: number; inverse: number }[] = [];
			let q = start;
			let wasForbidden = false;
			const count = difficulty === 'easy' ? 6 : 7;
			while (steps.length < count) {
				const row = [int(rng, 0, 1), int(rng, 0, 1)];
				if (difficulty === 'easy') {
					// Afterwards, the value would depend on which gate is faster.
					if (wasForbidden && !row[0] && !row[1]) continue;
					wasForbidden = row[0] === 1 && row[1] === 1;
					states.push(srLatch(q, row[0], row[1]));
				} else {
					const reset = difficulty === 'hard' && rng() < 0.25 ? 1 : 0;
					if (difficulty === 'hard') row.push(reset);
					const next = reset ? 0 : jkFlipFlop(q, row[0], row[1]);
					states.push({ q: next, inverse: 1 - next });
				}
				steps.push(row);
				q = states.at(-1)!.q;
			}
			const easy = difficulty === 'easy';
			const before = (index: number) => (index ? states[index - 1].q : start);
			const reason = ([a, b, reset = 0]: number[], index: number) =>
				reset
					? 'reset to 0'
					: a && b
						? easy
							? 'both gates output 0'
							: `toggled to ${1 - before(index)}`
						: a
							? 'set to 1'
							: b
								? 'reset to 0'
								: `stays ${before(index)}`;
			return {
				question: easy
					? `An SR latch made of two NOR gates stores Q = ${start}. These inputs follow one after the other. What are Q and its inverse /Q?`
					: `A JK flip-flop stores Q = ${start}. Each row shows the inputs at a rising clock edge (steigende Taktflanke)${difficulty === 'hard' ? '. R is a synchronous reset' : ''}. What is Q after it?`,
				tables: [
					{
						head: easy
							? ['Step', 'S', 'R', 'Q', '/Q']
							: ['Edge', 'J', 'K', ...(difficulty === 'hard' ? ['R'] : []), 'Q'],
						rows: steps.map((row, index) => [
							String(index + 1),
							...row.map(String),
							{
								id: `q-${index}`,
								label: `Q in row ${index + 1}`,
								format: bit,
								answer: String(states[index].q)
							},
							...(easy
								? [
										{
											id: `inverse-${index}`,
											label: `/Q in row ${index + 1}`,
											format: bit,
											answer: String(states[index].inverse)
										}
									]
								: [])
						])
					}
				],
				explanation: [
					easy
						? 'S sets Q to 1, R resets it to 0, and without both, the latch stores its value. With both, Q and /Q are 0, which is the forbidden state (irregulärer Zustand).'
						: 'J sets Q to 1, K resets it to 0, and without both, it stays the same. With both, it toggles, so there is no forbidden state.',
					...(difficulty === 'hard' ? ['The reset has priority over J and K.'] : []),
					`${steps.map((row, index) => `${index + 1}: ${reason(row, index)}`).join('; ')}.`
				]
			};
		},

		waveform(rng, difficulty) {
			const periods = difficulty === 'easy' ? 4 : 5;
			const half = 4;
			const clock = ('0'.repeat(half) + '1'.repeat(half)).repeat(periods);
			const start = int(rng, 0, 1);
			const kinds: Storage[] = {
				easy: ['rising' as const],
				medium: ['latch' as const, 'rising' as const],
				hard: ['latch' as const, 'rising' as const, 'falling' as const]
			}[difficulty];
			let data: string;
			let outputs: string[];
			// Every output has to change at least twice.
			do {
				// The input only changes in the middle of a phase, so never together with the clock.
				let level = int(rng, 0, 1);
				data = '';
				while (data.length < clock.length) {
					if (data.length % half === 2 && rng() < 0.6) level = 1 - level;
					data += level;
				}
				outputs = kinds.map((kind) => outputOf(kind, clock, data, start));
			} while (outputs.some((output) => (output.match(/01|10/g) ?? []).length < 2));
			const step = pick(rng, [1, 2]);
			// In the middle between two possible changes.
			const candidates = Array.from({ length: clock.length / 2 }, (_, index) => index * 2 + 1);
			const differing = candidates.filter((slot) =>
				kinds.length > 1
					? new Set(outputs.map((output) => output[slot])).size > 1
					: outputs[0][slot] !== data[slot]
			);
			const slots = [
				...new Set([...shuffle(rng, differing).slice(0, 4), ...shuffle(rng, candidates)])
			]
				.slice(0, 6)
				.sort((a, b) => a - b);
			const field = (kind: number, slot: number): Field => ({
				id: `${kinds[kind]}-${slot}`,
				label: `${names[kinds[kind]]} at ${slot * step} ns`,
				format: bit,
				answer: outputs[kind][slot]
			});
			return {
				question: `The clock CLK and the input D look like this, and Q is ${start} at the beginning. What is Q at the marked times${kinds.length > 1 ? ` for a D latch and ${kinds.length > 2 ? 'D flip-flops that react to the rising (FF ↑) and the falling edge (FF ↓)' : 'a D flip-flop that reacts to the rising edge (FF ↑)'}` : ' for a D flip-flop that reacts to the rising edge'}?`,
				figure: {
					signals: [
						{ name: 'CLK', levels: clock },
						{ name: 'D', levels: data }
					],
					step,
					labels: half * 2 * step,
					marks: slots.map((slot) => slot * step)
				},
				tables: [
					{
						head: ['Time', ...kinds.map((kind) => names[kind])],
						rows: slots.map((slot) => [
							`${slot * step} ns`,
							...kinds.map((_, index) => field(index, slot))
						])
					}
				],
				solution: {
					signals: [
						{ name: 'CLK', levels: clock },
						{ name: 'D', levels: data },
						...kinds.map((kind, index) => ({
							name: names[kind],
							levels: outputs[index]
						}))
					],
					step,
					labels: half * 2 * step
				},
				explanation: [
					...(kinds.includes('latch')
						? [
								'The latch is level-triggered (pegelgesteuert): while CLK is 1, Q follows D, and while it is 0, Q keeps the last value.'
							]
						: []),
					'The flip-flop is edge-triggered (flankengesteuert): it only looks at D at the moment of the edge and keeps this value until the next one.',
					...(kinds.includes('falling')
						? ['For the falling edge, the same applies to the moment when CLK changes from 1 to 0.']
						: [])
				]
			};
		},

		...quizGenerators<'storage'>({
			storage: {
				easy: [
					...classify('Which component is it?', parts, [
						{
							text: 'It has two inputs, one for setting and one for resetting, and no clock.',
							answer: 'SR latch',
							why: 'S and R are short for set and reset (Setzen und Rücksetzen).'
						},
						{
							text: 'It takes over its input at an edge of the clock, and only then.',
							answer: 'D flip-flop',
							why: 'The latch would pass on changes as long as the clock is 1.'
						}
					]),
					{
						text: 'What distinguishes sequential circuits (Schaltwerke) from combinational ones?',
						correct: ['They have a memory', 'Equal inputs can lead to different outputs'],
						wrong: ['They need no gates', 'Their outputs only depend on the clock'],
						why: 'The outputs also depend on what is stored. Feedback (Rückkopplung) between gates makes storing possible.'
					}
				],
				medium: [
					...classify('Which component is it?', parts, [
						{
							text: 'With both inputs at 1, its output changes with every clock edge.',
							answer: 'JK flip-flop',
							why: 'It toggles (Umschalten), which is handy for counters.'
						},
						{
							text: 'An inverter makes sure that set and reset are never active at the same time.',
							answer: 'D latch',
							why: 'D sets and the inverted D resets, both only while the clock is 1.'
						}
					]),
					{
						text: 'What are problems of an SR latch?',
						correct: [
							'There is a forbidden combination of inputs',
							'Short disturbances at the inputs can change it'
						],
						wrong: ['It loses its value after a few seconds', 'It can only store a 0'],
						why: 'It reacts at any time, as there is no clock that says when the inputs are valid.'
					},
					{
						text: 'What is the difference between a synchronous and an asynchronous reset?',
						answer: 'The synchronous one only works at a clock edge',
						wrong: [
							'The synchronous one also resets the clock itself',
							'The asynchronous one works at every second edge',
							'The asynchronous one sets the output to 1'
						],
						why: 'An asynchronous one works at once, even without a clock, but then a short disturbance is enough to trigger it.'
					}
				],
				hard: [
					{
						text: 'Two D latches in a row form a flip-flop for rising edges. When is each of them transparent?',
						answer: 'The first one while CLK is 0, the second one while it is 1',
						wrong: [
							'The first one while CLK is 1, the second one while it is 0',
							'Both while CLK is 1, but the second one a little later',
							'Both only at the moment in which CLK rises from 0 to 1'
						],
						why: 'At the rising edge, the first one closes and holds its value, and the second one passes it on. There is never a direct way from D to Q.'
					},
					{
						text: 'S and R of a NOR latch change from 1 to 0 at the same moment. Why can’t a simulation without delays handle this?',
						answer: 'Both outputs keep changing between 0 and 1 without end',
						wrong: [
							'Both outputs stay at 0, although one has to be 1',
							'The simulator doesn’t allow both inputs to be 1',
							'The output Q is 1 then, but should be 0'
						],
						why: 'Both gates see zeros and turn to 1, then both see ones, and so on. In reality, the faster gate wins, but nobody knows which one it is.'
					},
					{
						text: 'How does this process describe a reset of a flip-flop?',
						code: "process (clk) begin\n  if rising_edge(clk) then\n    if rst = '1' then q <= '0';\n    else q <= d;\n    end if;\n  end if;\nend process;",
						answer: 'As synchronous, since it is only checked at an edge',
						wrong: [
							'As asynchronous, since it comes before the data',
							'As asynchronous, since `rst` isn’t in the list',
							'As synchronous, since `rst` is compared with 1'
						],
						why: 'For an asynchronous one, `rst` would have to be in the sensitivity list and be checked outside of `rising_edge`.'
					},
					{
						text: 'Which changes turn a D flip-flop into one with a synchronous reset?',
						correct: [
							'An AND gate in front of D, with D and the inverted reset as inputs',
							'A multiplexer in front of D that chooses between D and 0'
						],
						wrong: [
							'An AND gate behind Q, with Q and the inverted reset as inputs',
							'An OR gate in front of the clock, with CLK and the reset as inputs'
						],
						why: 'It then stores a 0 at the next edge. Behind Q, the output would only be hidden, and the old value would come back.'
					}
				]
			}
		})
	}
};
