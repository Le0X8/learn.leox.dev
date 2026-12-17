import { int, pick, type Field, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { wholeNumber, yesNo } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { measure, violations, type Limits } from './timing';

type Kind = 'timing' | 'model' | 'types';

const rules = ['pulse', 'cycle', 'setup', 'late'] as const;

const types = ['SRAM', 'DRAM', 'Mask ROM', 'EEPROM or flash'] as const;

export const memoryTrainer: TrainerDefinition<Kind, never> = {
	slug: 'memory-trainer',
	kinds: {
		timing: 'Check a write access',
		model: 'RAM in VHDL',
		types: 'Kinds of memory'
	},
	difficulties: {
		easy: 'Two rules, basic ideas',
		medium: 'Three rules, reading code',
		hard: 'All rules, special cases'
	},
	targetSeconds: { timing: 50, model: 25, types: 20 },
	generators: {
		timing(rng, difficulty) {
			const limits: Limits = {
				cycle: pick(rng, [70, 80, 90, 120]),
				pulse: pick(rng, [12, 18, 22]),
				setup: pick(rng, [14, 16, 24]),
				late: pick(rng, [18, 28, 32])
			};
			const around = (limit: number) => limit + pick(rng, [-6, -4, -2, 0, 3, 5, 9]);
			// Late enough that early data still has a positive time.
			const address = int(rng, 9, 30) * 5;
			// On hard, the data may be there before the address.
			const data =
				address + (difficulty === 'hard' && rng() < 0.3 ? -int(rng, 5, 40) : around(limits.late));
			const falls = Math.max(data + around(limits.setup), address + 8);
			const rises = falls + around(limits.pulse);
			const nextAddress = Math.max(address + around(limits.cycle), rises + 2);
			const access = { address, data, falls, rises, nextAddress };
			const measured = measure(access);
			const broken = violations(access, limits);
			const used = rules.slice(0, { easy: 2, medium: 3, hard: 4 }[difficulty]);
			const texts = {
				pulse: {
					rule: 'Write pulse (R/W = 0)',
					limit: `≥ ${limits.pulse} ns`,
					label: 'Length of the write pulse in ns',
					how: `Write pulse: ${rises} − ${falls} = ${measured.pulse} ns, at least ${limits.pulse} ns needed`
				},
				cycle: {
					rule: 'Between two addresses',
					limit: `≥ ${limits.cycle} ns`,
					label: 'Cycle time in ns',
					how: `Cycle time (Zykluszeit): ${nextAddress} − ${address} = ${measured.cycle} ns, at least ${limits.cycle} ns needed`
				},
				setup: {
					rule: 'Data stable before R/W falls',
					limit: `≥ ${limits.setup} ns`,
					label: 'Stable data before R/W falls, in ns',
					how: `Stable data before the pulse: ${falls} − ${data} = ${measured.setup} ns, at least ${limits.setup} ns needed`
				},
				late: {
					rule: 'Data after the address',
					limit: `≤ ${limits.late} ns`,
					label: '',
					how:
						data < address
							? `The data was already there ${address - data} ns before the address, so it isn’t too late`
							: `Data after the address: ${data} − ${address} = ${measured.late} ns, at most ${limits.late} ns allowed`
				}
			};
			const fields = used.flatMap((rule): Field[] => [
				// How late the data is may be negative, so only the verdict is asked for.
				...(rule === 'late'
					? []
					: [
							{
								id: rule,
								label: texts[rule].label,
								format: wholeNumber,
								answer: String(measured[rule])
							}
						]),
				{
					id: `${rule}-ok`,
					label: `Rule ${used.indexOf(rule) + 1} fulfilled?`,
					format: yesNo,
					answer: broken.includes(rule) ? 'no' : 'yes'
				}
			]);
			const events = [
				{ time: address, text: 'The address changes' },
				{ time: data, text: 'The data changes' },
				{ time: falls, text: 'R/W falls to 0' },
				{ time: rises, text: 'R/W rises to 1' },
				{ time: nextAddress, text: 'The address changes again' }
			].sort((a, b) => a.time - b.time);
			return {
				question:
					'This happens while a value is written into an asynchronous RAM. Does it follow the rules?',
				givenTables: [
					{
						caption: 'Rules',
						head: ['Rule', 'Limit'],
						rows: used.map((rule, index) => [
							`${index + 1}. ${texts[rule].rule}`,
							texts[rule].limit
						])
					},
					{
						caption: 'Signals',
						head: ['Event', 'Time'],
						rows: events.map(({ time, text }) => [text, `${time} ns`])
					}
				],
				fields,
				explanation: [
					...used.map(
						(rule) => `${texts[rule].how}. ${broken.includes(rule) ? 'Violated.' : 'Fulfilled.'}`
					),
					...(difficulty === 'hard'
						? [
								'The rules don’t replace each other: early data is never too late, but it still has to be stable long enough before R/W falls.'
							]
						: [])
				]
			};
		},

		...quizGenerators<Exclude<Kind, 'timing'>>({
			model: {
				easy: [
					(rng) => {
						const address = int(rng, 6, 12);
						const bytes = pick(rng, [2, 8]);
						const words = 2 ** address;
						return {
							text: `A RAM has ${address} address lines, and each word has ${bytes} bytes. How many bytes does it store?`,
							answer: String(words * bytes),
							wrong: [String(address * bytes), String(words), String(words * bytes * 8)],
							why: `${address} bits can name 2^${address} = ${words} words. ${words} · ${bytes} = ${words * bytes} bytes.`
						};
					},
					{
						text: 'What is a `package` in VHDL useful for?',
						answer: 'Several files can use the same types',
						wrong: [
							'Several circuits fit on a single chip',
							'The simulation needs less memory',
							'The code can be compiled in any order'
						],
						why: 'It collects declarations such as types, constants and functions. Others include it with `use`.'
					},
					{
						text: 'Which signals does a simple RAM need to store a value?',
						correct: ['An address', 'The data', 'A signal that says whether to write'],
						wrong: ['The old content of the word', 'The size of the memory'],
						why: 'For reading, the address is enough, and the data appears at the output after the access time (Zugriffszeit).'
					}
				],
				medium: [
					{
						text: 'What does this type describe?',
						code: 'type table_t is array (0 to 63) of std_logic_vector(15 downto 0);',
						answer: '64 words with 16 bits each',
						wrong: [
							'16 words with 64 bits each',
							'63 words with 15 bits each',
							'64 words with 15 bits each'
						],
						why: 'Both limits are included: 0 to 63 are 64 elements, 15 down to 0 are 16 bits.'
					},
					{
						text: 'What is a `generic` in an entity?',
						answer: 'A constant that is chosen for each instance',
						wrong: [
							'A signal that every instance can change',
							'A port whose direction isn’t known yet',
							'A type that fits to every signal'
						],
						why: 'So the same description can be used for memories of different sizes.'
					},
					{
						text: 'A process should only write when the signal `we` changes from 1 to 0. Which conditions fit?',
						correct: ['`falling_edge(we)`', "`we'event and we = '0'`"],
						wrong: ["`we = '0'`", '`rising_edge(we)`'],
						why: 'Only comparing with 0 would be true for the whole time in which `we` is 0, for example if the data changes.'
					},
					{
						text: 'An address is a `std_logic_vector`. What has to be done to use it as the index of an array?',
						answer: 'Convert it into an integer',
						wrong: ['Reverse its order', 'Store it in a flip-flop', 'Extend it to 32 bits'],
						why: 'Usually with `to_integer(unsigned(address))` from `numeric_std`. `unsigned` says how to interpret the bits.'
					}
				],
				hard: [
					{
						text: 'What does this statement do in a simulation?',
						code: 'assert width >= 9 ns\n  report "pulse too short" severity warning;',
						answer: 'It reports something if the condition is false',
						wrong: [
							'It reports something if the condition is true',
							'It waits until the condition is true',
							'It makes the pulse as long as necessary'
						],
						why: 'An `assert` states what should be true. With the severity `failure`, the simulation would usually stop. Synthesis ignores it.'
					},
					{
						text: 'A process has to measure how long ago an event was. How can it do this?',
						correct: [
							'Store `now` in a variable at the event and subtract it later',
							'Ask for the attribute `last_event` of the signal'
						],
						wrong: [
							'Count the lines that were executed',
							'Use the attribute `length` of the signal'
						],
						why: '`now` is the current time of the simulation. Both only work in simulations, not in real hardware.'
					},
					{
						text: 'Reading in a model is described by `q <= mem(index) after 30 ns;`, in a process sensitive to the address. The address changes twice within 10 ns. What appears at `q`?',
						answer: 'Only the word of the second address',
						wrong: [
							'Both words, one after the other',
							'Only the word of the first address',
							'A mixture of both words'
						],
						why: 'The second assignment replaces the first one, which was still pending, because the delay is inertial.'
					},
					{
						text: 'Why must the data not change during a write pulse?',
						answer: 'It is unclear which of the values would be stored',
						wrong: [
							'The address would change together with the data',
							'The memory would lose all of its other words',
							'The pulse would end as soon as the data changes'
						],
						why: 'Some cells may already have taken over the old value and others the new one. A model can compare the data at the beginning and at the end of the pulse.'
					}
				]
			},
			types: {
				easy: [
					...classify('Which kind of memory is it?', types, [
						{
							text: 'It is the main memory (Hauptspeicher) of most computers.',
							answer: 'DRAM',
							why: 'It is cheap and dense, as every bit only needs one transistor and one capacitor (Kondensator).'
						},
						{
							text: 'It is used for the caches of a processor.',
							answer: 'SRAM',
							why: 'It is fast, but every bit needs about six transistors.'
						}
					]),
					{
						text: 'What distinguishes ROM from RAM?',
						correct: [
							'It keeps its content without power',
							'It can’t be written as easily and quickly'
						],
						wrong: [
							'Its words have to be read one after the other',
							'It doesn’t need any addresses'
						],
						why: 'ROM is nonvolatile (nichtflüchtig). Random access is possible with both, despite the names.'
					}
				],
				medium: [
					...classify('Which kind of memory is it?', types, [
						{
							text: 'Its content has to be refreshed regularly, even while the power is on.',
							answer: 'DRAM',
							why: 'The capacitors lose their charge within milliseconds. Reading also destroys the charge, so it is written back.'
						},
						{
							text: 'Its content is determined during production and can never be changed.',
							answer: 'Mask ROM',
							why: 'This is only worthwhile for large quantities. A mistake makes all chips useless.'
						}
					]),
					{
						text: 'What does one cell of an SRAM consist of?',
						answer: 'Two inverters that feed each other, with two access transistors',
						wrong: [
							'A capacitor that stores the charge, with a single transistor',
							'A transistor with an insulated gate that traps electrons',
							'A fuse that is either intact or burnt through'
						],
						why: 'The loop of inverters keeps its state as long as there is power, like a latch. So no refresh is needed.'
					},
					{
						text: 'Which kinds of ROM can be written after production?',
						correct: ['PROM', 'EPROM', 'EEPROM'],
						wrong: ['Mask ROM'],
						why: 'A PROM only once. An EPROM is erased with ultraviolet light, and an EEPROM electrically.'
					}
				],
				hard: [
					{
						text: 'How does flash memory differ from an ordinary EEPROM?',
						answer: 'It is erased in whole blocks',
						wrong: [
							'It loses its content without power',
							'It is erased with ultraviolet light',
							'It can only be written once'
						],
						why: 'This saves area and makes it cheap, for example in SSDs. Both wear out (Verschleiß) after many write cycles.'
					},
					{
						text: 'Why does a synchronous DRAM (SDRAM) transfer more data than an asynchronous one?',
						answer: 'Its clock allows bursts and overlapping accesses',
						wrong: [
							'Its cells are made of flip-flops instead of capacitors',
							'Its content never has to be refreshed',
							'Its addresses are sent together with the data'
						],
						why: 'The time until the first word hardly changes, but the next ones follow with every cycle. DDR uses both clock edges.'
					},
					{
						text: 'Why isn’t the whole main memory made of SRAM?',
						correct: ['It would be much more expensive', 'It would take up more area per bit'],
						wrong: ['It would need a refresh', 'It would be slower than DRAM'],
						why: 'So computers combine both: small, fast caches and a large, slower main memory (Speicherhierarchie).'
					},
					{
						text: 'In a DRAM, the address arrives in two parts, row and column. What is the advantage?',
						answer: 'The chip needs fewer pins for the address',
						wrong: [
							'The chip can read two words at the same time',
							'The cells keep their charge for longer',
							'The address can’t be changed by accident'
						],
						why: 'The row is read into a buffer first. More words of the same row are then available quickly.'
					}
				]
			}
		})
	}
};
