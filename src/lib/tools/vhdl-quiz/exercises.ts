import { int, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

type Kind = 'structure' | 'code' | 'simulation';

const words = ['`entity`', '`architecture`', '`component`', '`port map`', '`signal`'] as const;

const stages = [
	'Syntax check',
	'Analysis',
	'Elaboration',
	'Simulation run',
	'Waveform viewer'
] as const;

export const vhdlQuiz: TrainerDefinition<Kind, never> = {
	slug: 'vhdl-quiz',
	kinds: {
		structure: 'Parts of a description',
		code: 'Read VHDL',
		simulation: 'Simulate and test'
	},
	difficulties: {
		easy: 'Keywords and basic ideas',
		medium: 'Processes, hierarchies, tools',
		hard: 'Order of execution and typical mistakes'
	},
	targetSeconds: { structure: 20, code: 30, simulation: 20 },
	generators: quizGenerators<Kind>({
		structure: {
			easy: [
				...classify('Which keyword of VHDL fits?', words, [
					{
						text: 'It describes a circuit from the outside, as a black box with inputs and outputs.',
						answer: '`entity`',
						why: 'The inputs and outputs are its ports (Anschlüsse).'
					},
					{
						text: 'It describes what is inside of a circuit.',
						answer: '`architecture`',
						why: 'An entity can have several architectures, such as a simple one for tests and a detailed one.'
					}
				]),
				{
					text: 'What is VHDL used for?',
					correct: ['Describing circuits', 'Simulating circuits'],
					wrong: ['Programming operating systems', 'Drawing circuit boards by hand'],
					why: 'It is a hardware description language (Hardwarebeschreibungssprache). Tools can also create real circuits from it, which is called synthesis.'
				}
			],
			medium: [
				...classify('Which keyword of VHDL fits?', words, [
					{
						text: 'It connects the ports of an instance with signals of the surrounding circuit.',
						answer: '`port map`',
						why: 'In `port map (a => x)`, the port of the component is on the left and the own signal on the right.'
					},
					{
						text: 'It announces another circuit inside of an architecture, so that it can be used there.',
						answer: '`component`',
						why: 'Its ports have to match the entity of the other circuit. Each use is an instance (Instanz) with a label.'
					}
				]),
				{
					text: 'How are the statements inside of a `process` executed?',
					answer: 'One after the other',
					wrong: ['All at the same time', 'In a random order', 'Only once, at the start'],
					why: 'The process as a whole runs concurrently (nebenläufig) with all other processes and assignments of the architecture.'
				},
				{
					text: 'Which statements about descriptions by structure and by behavior are true?',
					correct: [
						'The structure consists of connected components',
						'A behavior can be described by a process'
					],
					wrong: ['A behavior can’t be simulated', 'Both can’t be used in the same architecture'],
					why: 'A structural description (Strukturbeschreibung) is like a circuit diagram, a behavioral one (Verhaltensbeschreibung) like a program.'
				}
			],
			hard: [
				{
					text: 'What is the difference between a `signal` and a `variable` in a process?',
					answer: 'A signal only changes when the process waits or ends',
					wrong: [
						'A variable only changes when the process waits or ends',
						'A variable can be read by all other processes as well',
						'A signal loses its value at the end of the process'
					],
					why: 'A variable is assigned with `:=` and changes at once. For signals, `<=` only plans the new value.'
				},
				{
					text: 'What is the sensitivity list of a process?',
					answer: 'The signals whose changes make it run again',
					wrong: [
						'The signals that the process is allowed to change',
						'The signals whose values must never be unknown',
						'The signals that are shown in the waveform'
					],
					why: 'If an input is missing in the list of a combinational process, the simulation keeps an old value that real gates wouldn’t.'
				},
				{
					text: 'A combinational process has an `if` without an `else`. What can happen?',
					correct: [
						'Synthesis creates a latch',
						'The output keeps its old value if the condition is false'
					],
					wrong: ['The output becomes 0', 'The code can’t be analyzed'],
					why: 'Nothing is assigned in the other case, so something has to remember the value. A default at the beginning of the process prevents it.'
				},
				{
					text: 'Two concurrent statements of an architecture swap places in the file. What changes?',
					answer: 'Nothing',
					wrong: [
						'The second one is executed later',
						'The first one has priority',
						'The delays add up in another order'
					],
					why: 'They describe hardware that exists at the same time. The order only matters inside of a process.'
				}
			]
		},
		code: {
			easy: [
				{
					text: 'Which gate is this?',
					code: 'q <= not (u or v);',
					answer: 'NOR',
					wrong: ['NAND', 'XOR', 'AND'],
					why: 'It is an inverted OR. `u nor v` would be the same.'
				},
				{
					text: 'What is the direction of `z`?',
					code: 'port (\n  u, v : in std_logic;\n  z    : out std_logic\n);',
					answer: 'It leaves the circuit',
					wrong: ['It enters the circuit', 'It works in both directions', 'It only exists inside'],
					why: '`out` is an output. Signals that only exist inside are declared in the architecture.'
				},
				{
					text: 'Which statements about this declaration are true?',
					code: 'signal d : std_logic_vector(7 downto 0);',
					correct: ['`d` has 8 bits', '`d(7)` is the leftmost bit'],
					wrong: ['`d` has 7 bits', '`d(0)` is the leftmost bit'],
					why: 'With `downto`, the bits are numbered like the digits of a binary number, with the highest position on the left.'
				},
				{
					text: 'What does `open` mean in this instance?',
					code: 'u1 : counter port map (clk => tick, q => value, overflow => open);',
					answer: 'The output `overflow` isn’t connected to anything',
					wrong: [
						'The output `overflow` is set to `Z` by the instance',
						'The output `overflow` can be read by every other circuit',
						'The output `overflow` stays at its default value `0`'
					],
					why: 'Unused outputs can stay open. Inputs usually need a signal or a constant.'
				},
				(rng) => {
					const half = int(rng, 2, 12);
					return {
						text: `A testbench creates its clock like this. How long is one clock period?`,
						code: `signal clk : std_logic := '0';\n-- …\nclk <= not clk after ${half} ns;`,
						answer: `${2 * half} ns`,
						wrong: [`${half} ns`, `${4 * half} ns`, `${half / 2} ns`],
						why: `The clock changes every ${half} ns, and a period has a rising and a falling half: 2 · ${half} = ${2 * half} ns.`
					};
				}
			],
			medium: [
				{
					text: 'Which circuit does this code describe?',
					code: "with sel select\n  z <= u when '0',\n       v when others;",
					answer: 'A 2:1 multiplexer',
					wrong: ['A 1:2 demultiplexer', 'A half adder', 'A D latch'],
					why: '`sel` chooses one of two inputs. `others` is necessary, as `std_logic` has more values than 0 and 1.'
				},
				{
					text: 'What does the `=>` in the last line connect?',
					code: 'inv1 : inverter port map (x => start, y => stop);',
					answer: 'The port `x` of the inverter with the signal `start`',
					wrong: [
						'The signal `start` with the signal `stop`',
						'The signal `x` with the port `start` of the inverter',
						'The inverter with a file called `start`'
					],
					why: 'Port on the left, own signal on the right. With names, the order of the ports doesn’t matter.'
				},
				{
					text: 'Which statements about this code are true?',
					code: 'process (clk) begin\n  if rising_edge(clk) then\n    q <= d;\n  end if;\nend process;',
					correct: ['It describes a D flip-flop', '`q` keeps its value between the edges'],
					wrong: ['It describes a D latch', '`q` follows `d` while `clk` is 1'],
					why: "For a latch, the condition would be `clk = '1'`, and `d` would be in the sensitivity list, too."
				},
				(rng) => {
					const width = int(rng, 5, 12);
					const low = int(rng, 1, 3);
					const high = width - int(rng, 1, 2);
					return {
						text: 'How many bits does `part` need?',
						code: `signal word : std_logic_vector(${width} downto 0);\n-- …\npart <= word(${high} downto ${low});`,
						answer: String(high - low + 1),
						wrong: [String(high - low), String(high - low + 2), String(width + 2)],
						why: `Both limits are included: ${high} − ${low} + 1 = ${high - low + 1}.`
					};
				},
				{
					text: 'What does `z` become if `s` is 1?',
					code: "z <= u when s = '0' else v;",
					answer: 'The value of `v`',
					wrong: ['The value of `u`', 'Always `0`', '`X`, as no case is chosen'],
					why: 'A conditional assignment (bedingte Zuweisung) checks the conditions from left to right. The last `else` covers all other values, also `X` or `Z`.'
				},
				{
					text: 'Which statements about this process are true?',
					code: "process begin\n  wait until rising_edge(clk);\n  if clr = '1' then n <= '0';\n  elsif en = '1' then n <= not n;\n  end if;\nend process;",
					correct: [
						'It describes a flip-flop with a synchronous reset',
						'`n` keeps its value if `clr` and `en` are 0'
					],
					wrong: ['It needs a sensitivity list to work', '`n` toggles while `clk` is 1'],
					why: 'A process with `wait` mustn’t have a sensitivity list: it stops at the `wait` and continues at the next rising edge. Without an assignment, the signal keeps its value.'
				},
				(rng) => {
					const left = int(rng, 2, 6);
					const right = int(rng, 3, 8);
					return {
						text: 'How many bits does `wide` need?',
						code: `signal small : std_logic_vector(${right - 1} downto 0);\n-- …\nwide <= "${'0'.repeat(left)}" & small;`,
						answer: String(left + right),
						wrong: [String(left + right - 1), String(right), String(left * right)],
						why: `\`&\` puts vectors one after the other: ${left} zeros on the left and the ${right} bits of \`small\`. Such leading zeros extend a number without changing its value.`
					};
				}
			],
			hard: [
				{
					text: 'Before a rising edge, `a` is 1, `b` is 0 and `c` is 0. What are they afterwards?',
					code: 'if rising_edge(clk) then\n  b <= a;\n  c <= b;\nend if;',
					answer: '`b` is 1, `c` is 0',
					wrong: ['`b` is 1, `c` is 1', '`b` is 0, `c` is 0', '`b` is 0, `c` is 1'],
					why: 'Signals only change at the end of the process, so `c` gets the old value of `b`. This is a shift register (Schieberegister).'
				},
				{
					text: '`t` is a variable and 0 at first, `a` is 1. What is assigned to the signal `z`?',
					code: "t := a;\nt := not t;\nz <= t;\nt := '1';",
					answer: '0',
					wrong: ['1', 'The value of `t` from the last run', 'Both values, one after the other'],
					why: 'Variables change at once: `t` is 1, then 0. `z` gets this 0, and the last line no longer matters for it.'
				},
				{
					text: 'What happens to `z` if `a` is 1 and `b` is 0?',
					code: 'z <= a;\nz <= b;\n-- both directly in the architecture, z is std_logic',
					answer: 'It becomes `X`',
					wrong: ['It becomes `0`', 'It becomes `1`', 'It becomes `Z`'],
					why: 'These are two drivers at the same time, and they contradict each other. In a process, the last assignment would win.'
				},
				{
					text: 'Which statements about this code are true?',
					code: 'gen : for i in 0 to 5 generate\n  g : inverter port map (x => a(i), y => b(i));\nend generate;',
					correct: ['It creates 6 inverters', 'All inverters work at the same time'],
					wrong: ['It creates 5 inverters', 'It uses one inverter six times in a row'],
					why: '`generate` copies hardware. It isn’t a loop that is executed over time.'
				},
				{
					text: 'What does this declaration describe?',
					code: 'type phase_t is (idle, load, run, done);\nsignal phase : phase_t := idle;',
					answer: 'The states of a state machine, by name',
					wrong: [
						'An array of four signals that run in parallel',
						'Four processes that are started one after the other',
						'Four constants with the values 0, 1, 2 and 3 in binary'
					],
					why: 'An enumeration type (Aufzählungstyp) keeps the code readable. A `case phase is … when idle => …` then decides what to do in each state, and synthesis chooses the bits.'
				},
				{
					text: 'A testbench ends with `assert false report "all checks done";` and no severity. What happens?',
					answer: 'A note is shown, and the simulation goes on',
					wrong: [
						'The simulation stops with an error right there',
						'Nothing, since the condition is always false',
						'The testbench is started once more from the start'
					],
					why: 'Without a severity, it is a `note`. So it is usually followed by `wait;`, or a running clock has to be stopped otherwise.'
				}
			]
		},
		simulation: {
			easy: [
				{
					text: 'What is a testbench?',
					answer: 'A description that feeds a circuit with inputs',
					wrong: [
						'A device for measuring finished chips',
						'A list of all the errors in a circuit',
						'A faster version of the same circuit'
					],
					why: 'It creates an instance of the circuit and changes its inputs over time. It usually has no ports itself.'
				},
				{
					text: 'What does a waveform (Signalverlauf) show?',
					answer: 'The values of signals over time',
					wrong: ['The gates of a circuit', 'The order of the files', 'The power a circuit needs'],
					why: 'The simulator records them in a file, for example in the VCD format, and a viewer such as GTKWave draws them.'
				},
				{
					text: 'What can be found out with a simulation?',
					correct: ['Whether the outputs are right', 'When the signals change'],
					wrong: ['Whether the circuit has no mistakes at all', 'How much the chip will cost'],
					why: 'It only checks the inputs that were tried. A missing case stays unnoticed.'
				}
			],
			medium: [
				...classify('Which step of working with GHDL is it?', stages, [
					{
						text: 'The file is compiled and stored in the library of the project.',
						answer: 'Analysis',
						why: 'This is the option `-a`. Other files can only use what was analyzed before.'
					},
					{
						text: 'The top-level circuit and everything it uses are put together.',
						answer: 'Elaboration',
						why: 'This is the option `-e`. It gets the name of the top unit, not of a file.'
					}
				]),
				{
					text: 'Which rules apply to the order in which files are analyzed?',
					correct: [
						'Packages come before the files that use them',
						'An entity comes before its architecture'
					],
					wrong: ['The testbench comes first', 'Files are sorted by their names'],
					why: 'So begin with the simplest components and end with the testbench.'
				},
				{
					text: 'In a waveform, an output is `U` all the time, although all inputs have values. What are possible causes?',
					correct: [
						'The circuit never assigns anything to it',
						'No description was found for the instance'
					],
					wrong: ['Two drivers contradict each other', 'Its driver was switched off'],
					why: 'U means that nothing has ever driven the signal. A conflict would be shown as X and a disconnected driver as Z.'
				}
			],
			hard: [
				{
					text: 'What is the statement `wait;` without a condition useful for at the end of a testbench?',
					answer: 'It keeps the process from starting again',
					wrong: [
						'It waits until all outputs are stable',
						'It waits for the user to press a key',
						'It deletes the recorded waveform'
					],
					why: 'A process without a sensitivity list is a loop. Without the `wait`, all inputs would be repeated forever.'
				},
				{
					text: 'A testbench ends with `assert false report "done" severity failure;`. What does the message mean?',
					answer: 'The simulation was stopped on purpose',
					wrong: [
						'One of the outputs had a wrong value',
						'The testbench couldn’t be compiled',
						'The circuit was too slow for the inputs'
					],
					why: 'The condition is always false, so it triggers when this line is reached. It is a common way to end simulations with a running clock.'
				},
				{
					text: 'Which circuits can be tested completely with a few hundred inputs?',
					correct: ['An adder for two numbers with 4 bits', 'A 3:8 decoder'],
					wrong: ['An adder for two numbers with 32 bits', 'A processor'],
					why: '4 + 4 inputs have 2^8 = 256 combinations, 64 inputs have 2^64. Larger circuits need well-chosen examples, above all at the limits.'
				},
				{
					text: 'What can be simulated, but not synthesized?',
					correct: ['`wait for 20 ns;`', 'An `assert` with a report'],
					wrong: ['`if rising_edge(clk)`', 'An addition of two vectors'],
					why: 'Real gates have the delay that they have. Synthesis usually ignores such lines or rejects them.'
				}
			]
		}
	})
};
