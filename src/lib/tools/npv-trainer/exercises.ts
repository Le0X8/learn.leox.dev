import {
	annuityFactor,
	internalRate,
	netPresentValue,
	positiveRoot,
	signChanges
} from '#lib/finance/math.js';
import {
	euro,
	euroField,
	flowTable,
	numberField,
	percent,
	rateField,
	short,
	show,
	step
} from '#lib/finance/numbers.js';
import { formula, type FinanceVisual } from '#lib/finance/visual.js';
import { int, pick, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

const npvHint = formula(
	'C_{0} = CF_{0} + CF_{1} / (1 + i) + … + CF_{n} / (1 + i)^{n}',
	'Worth it if C_{0} > 0'
);

/** Investment whose rate of return is close to `rate`. */
function randomFlows(
	rng: Rng,
	years: number,
	rate: number,
	price = int(rng, 8, 62) * 150
): number[] {
	const even = price / annuityFactor(rate, years);
	const flows = Array.from(
		{ length: years },
		() => Math.round((even * int(rng, 75, 125)) / 500) * 5
	);
	return [-price, ...flows];
}

const summands = (flows: readonly number[], rate: number) =>
	flows
		.map((flow, t) => show(flow / (1 + rate) ** t))
		.join(' + ')
		.replaceAll('+ -', '− ')
		.replace(/^-/, '−');

type Kind =
	'npv' | 'ranking' | 'chain' | 'growth' | 'irr' | 'irr-count' | 'chart' | 'rate' | 'reasons';

export const npvTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'npv-trainer',
	kinds: {
		npv: 'Net present value',
		ranking: 'Compare alternatives',
		chain: 'Repeated projects',
		growth: 'Growing payments',
		irr: 'Internal rate of return',
		'irr-count': 'How many internal rates?',
		chart: 'Read the NPV curve',
		rate: 'Choose the discount rate',
		reasons: 'Reasons and decisions'
	},
	difficulties: {
		easy: 'Few payments',
		medium: 'More payments and comparisons',
		hard: 'Different terms, reinvestment and unknown values'
	},
	targetSeconds: {
		npv: 80,
		ranking: 110,
		chain: 100,
		growth: 60,
		irr: 80,
		'irr-count': 30,
		chart: 40,
		rate: 45,
		reasons: 25
	},
	generators: {
		npv(rng, difficulty) {
			const years = { easy: 2, medium: 4, hard: 3 }[difficulty];
			const rate = step(rng, 0.03, 0.12, 0.01);
			const flows = randomFlows(rng, years, rate + step(rng, -0.03, 0.06, 0.01));
			const value = netPresentValue(rate, flows);
			if (difficulty === 'hard') {
				const wanted = int(rng, 2, 12) * 100;
				const t = int(rng, 1, years);
				const known = flows.map((flow, index) => (index === t ? 0 : flow));
				const needed = (wanted - netPresentValue(rate, known)) * (1 + rate) ** t;
				return {
					question: `An investment costs ${euro(-flows[0])}. The payment at t = ${t} isn’t known yet, the discount rate is ${percent(rate)}. How high does it have to be for a net present value of ${euro(wanted)}?`,
					givenTables: [
						{
							head: ['t', ...flows.map((_, index) => String(index))],
							rows: [
								['Cash flow in €', ...flows.map((flow, index) => (index === t ? '?' : short(flow)))]
							]
						}
					],
					fields: [
						euroField({
							id: 'needed',
							label: `Payment at t = ${t} in €`,
							german: 'Einzahlung',
							value: needed,
							scale: -flows[0],
							mistakes: [
								{
									value: needed / (1 + rate) ** t,
									note: `That is its present value. Compound it to t = ${t}.`
								},
								{
									value: -netPresentValue(rate, known) * (1 + rate) ** t,
									note: 'That is for a net present value of zero.'
								}
							]
						})
					],
					hint: npvHint,
					explanation: [
						`Without the payment, the net present value is ${euro(netPresentValue(rate, known))}.`,
						`Its present value has to be ${euro(wanted - netPresentValue(rate, known))}.`,
						`At t = ${t}, that is ${short(1 + rate)}^{${t}} times as much: ${euro(needed)}.`
					]
				};
			}
			return {
				question: `What is the net present value of this investment at ${percent(rate)}? Is it worth it?`,
				givenTables: [flowTable([{ name: 'Cash flow in €', flows }])],
				fields: [
					euroField({
						id: 'npv',
						label: 'Net present value in €',
						german: 'Kapitalwert',
						value,
						scale: -flows[0],
						mistakes: [
							{ value: value - flows[0], note: 'Subtract the payment at t = 0.' },
							{
								value: value / (1 + rate),
								note: 'The first payment is at t = 0, so it isn’t discounted.'
							},
							{ value: flows.reduce((a, b) => a + b, 0), note: 'You forgot to discount.' },
							{ value: value * (1 + rate) ** years, note: 'That is the final value.' }
						]
					}),
					{
						id: 'worth',
						label: 'Worth it',
						german: 'Vorteilhaft',
						format: choice(['Yes', 'No']),
						answer: value > 0 ? 'Yes' : 'No'
					}
				],
				hint: npvHint,
				explanation: [
					`C_{0} = ${summands(flows, rate)} = ${euro(value)}.`,
					value > 0
						? 'It is positive: the investment is better than putting the money on the capital market.'
						: 'It is negative: the capital market is the better choice.'
				]
			};
		},

		ranking(rng, difficulty) {
			const rate = step(rng, 0.03, 0.09, 0.01);
			const price = int(rng, 11, 64) * 200;
			const a = randomFlows(rng, 3, rate + step(rng, 0.01, 0.06, 0.01), price);
			const b = randomFlows(
				rng,
				difficulty === 'easy' ? 3 : 2,
				rate + step(rng, 0, 0.06, 0.01),
				price
			);
			if (difficulty === 'hard') {
				const invest = int(rng, 5, 11) * 100;
				const other = rate + step(rng, 0.02, 0.05, 0.01);
				const extra = -invest + (invest * (1 + other) ** 2) / (1 + rate) ** 2;
				const [first, second] = [netPresentValue(rate, a), netPresentValue(rate, b)];
				return {
					question: `Only one of the projects is possible. With B, ${euro(invest)} of the money are left at t = 1, which can be invested at ${percent(other)} per year for two years, as an extra. The discount rate is ${percent(rate)}. What is the value of both alternatives today?`,
					givenTables: [
						flowTable([
							{ name: 'A in €', flows: a },
							{ name: 'B in €', flows: b }
						])
					],
					fields: [
						euroField({
							id: 'a',
							label: 'NPV of A in €',
							german: 'Kapitalwert',
							value: first,
							scale: price
						}),
						euroField({
							id: 'b',
							label: 'NPV of B with the extra in €',
							german: 'Kapitalwert mit Ergänzungsinvestition',
							value: second + extra / (1 + rate),
							scale: price,
							mistakes: [
								{ value: second, note: 'The extra investment has a net present value, too.' },
								{ value: second + extra, note: 'The extra starts at t = 1. Discount it to today.' }
							]
						}),
						{
							id: 'better',
							label: 'Better choice',
							format: choice(['A', 'B']),
							answer: first > second + extra / (1 + rate) ? 'A' : 'B'
						}
					],
					hint: npvHint,
					explanation: [
						`A: ${euro(first)}. B alone: ${euro(second)}.`,
						`The extra has the net present value −${short(invest)} + ${short(invest)} · ${short(1 + other)}² / ${short(1 + rate)}² = ${euro(extra)} at t = 1, which is ${euro(extra / (1 + rate))} today.`,
						'Investing at the discount rate itself would add nothing, so such extras only count if they bring another rate.'
					]
				};
			}
			const [first, second] = [netPresentValue(rate, a), netPresentValue(rate, b)];
			return {
				question: `Which of the two is the better choice at ${percent(rate)}? Compare their net present values.`,
				givenTables: [
					flowTable([
						{ name: 'A in €', flows: a },
						{ name: 'B in €', flows: b }
					])
				],
				fields: [
					euroField({
						id: 'a',
						label: 'NPV of A in €',
						german: 'Kapitalwert',
						value: first,
						scale: price
					}),
					euroField({
						id: 'b',
						label: 'NPV of B in €',
						german: 'Kapitalwert',
						value: second,
						scale: price
					}),
					{
						id: 'better',
						label: 'Best choice',
						format: choice(['A', 'B', 'None of them']),
						answer: Math.max(first, second) <= 0 ? 'None of them' : first > second ? 'A' : 'B'
					}
				],
				hint: npvHint,
				explanation: [
					`A: ${summands(a, rate)} = ${euro(first)}.`,
					`B: ${summands(b, rate)} = ${euro(second)}.`,
					'The highest net present value wins, as long as it is positive. On a perfect capital market, the terms may differ, as other money earns the discount rate, which adds nothing.'
				]
			};
		},

		chain(rng, difficulty) {
			const rate = step(rng, 0.04, 0.1, 0.01);
			const [termA, termB] = pick(rng, [
				[2, 3],
				[2, 4],
				[3, 4],
				[3, 6]
			]);
			const [a, b] = [int(rng, 6, 24) * 50 + 10, int(rng, 9, 34) * 50 + 20];
			const chain = (value: number, term: number, times: number) =>
				Array.from({ length: times }, (_, k) => value / (1 + rate) ** (k * term)).reduce(
					(x, y) => x + y
				);
			const forever = (value: number, term: number) => value / (1 - (1 + rate) ** -term);
			const hint = formula(
				'Chain: C_{0} + C_{0} / (1 + i)^{n} + C_{0} / (1 + i)^{2n} + …',
				'Forever: C_{0} / (1 − (1 + i)^{−n})'
			);
			if (difficulty === 'easy') {
				const times = int(rng, 2, 4);
				const value = chain(a, termA, times);
				return {
					question: `A project over ${termA} years has a net present value of ${euro(a)} at ${percent(rate)}. It is carried out ${times} times in a row, and each one starts when the last one ends. What is the net present value of all of them?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Net present value in €',
							german: 'Kapitalwert der Investitionskette',
							value,
							mistakes: [
								{ value: a * times, note: 'The later projects have to be discounted.' },
								{
									value: a * annuityFactor(rate, times),
									note: `They start every ${termA} years, the first one today.`
								}
							]
						})
					],
					hint,
					explanation: [
						`The projects start at t = ${Array.from({ length: times }, (_, k) => k * termA).join(', ')}.`,
						`Discounted to today: ${Array.from({ length: times }, (_, k) => show(a / (1 + rate) ** (k * termA))).join(' + ')} = ${euro(value)}.`
					]
				};
			}
			if (difficulty === 'medium') {
				const horizon = termB % termA === 0 ? termB : termA * termB;
				const [first, second] = [
					chain(a, termA, horizon / termA),
					chain(b, termB, horizon / termB)
				];
				return {
					question: `Both projects can be repeated as often as you like. A runs ${termA} years and has a net present value of ${euro(a)}, B runs ${termB} years and has ${euro(b)}. The discount rate is ${percent(rate)}. Compare them over the shortest common horizon.`,
					fields: [
						numberField({
							id: 'horizon',
							label: 'Common horizon in years',
							german: 'Gemeinsamer Planungshorizont',
							value: horizon,
							exact: true
						}),
						euroField({
							id: 'a',
							label: 'Chain of A in €',
							value: first,
							mistakes: [{ value: a, note: 'That is a single project.' }]
						}),
						euroField({
							id: 'b',
							label: 'Chain of B in €',
							value: second,
							mistakes: horizon === termB ? [] : [{ value: b, note: 'That is a single project.' }]
						}),
						{
							id: 'better',
							label: 'Better choice',
							format: choice(['A', 'B']),
							answer: first > second ? 'A' : 'B'
						}
					],
					hint,
					explanation: [
						`After ${horizon} years, both end at the same time: ${horizon / termA} times A, ${horizon / termB === 1 ? 'once' : `${horizon / termB} times`} B.`,
						`A: ${euro(first)}, B: ${euro(second)}.`
					]
				};
			}
			const [first, second] = [forever(a, termA), forever(b, termB)];
			return {
				question: `A runs ${termA} years with a net present value of ${euro(a)}, B runs ${termB} years with ${euro(b)}. The discount rate is ${percent(rate)}. Each of them could be repeated forever. What are the net present values of both chains?`,
				fields: [
					euroField({
						id: 'a',
						label: 'Infinite chain of A in €',
						german: 'Unendliche Investitionskette',
						value: first,
						mistakes: [
							{
								value: a / rate,
								note: 'It is only earned once per term, and for the first time today.'
							}
						]
					}),
					euroField({
						id: 'b',
						label: 'Infinite chain of B in €',
						value: second,
						mistakes: [
							{
								value: b / rate,
								note: 'It is only earned once per term, and for the first time today.'
							}
						]
					}),
					{
						id: 'better',
						label: 'Better choice',
						format: choice(['A', 'B']),
						answer: first > second ? 'A' : 'B'
					}
				],
				hint,
				explanation: [
					`A: ${short(a)} / (1 − ${short(1 + rate)}^{−${termA}}) = ${euro(first)}.`,
					`B: ${short(b)} / (1 − ${short(1 + rate)}^{−${termB}}) = ${euro(second)}.`,
					'The equivalent annuities lead to the same order, as they are this value times i.'
				]
			};
		},

		growth(rng, difficulty) {
			const rate = step(rng, 0.055, 0.115, 0.005);
			const growth = step(rng, 0.005, 0.035, 0.005);
			const first = int(rng, 12, 88) * 25;
			const value = first / (rate - growth);
			const hint = formula('V_{0} = CF_{1} / (i − g)', 'Only if g < i');
			if (difficulty === 'easy')
				return {
					question: `A company pays its owners ${euro(first)} in one year, and ${percent(growth)} more every year after that, forever. The discount rate is ${percent(rate)}. What is it worth today?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Value in €',
							german: 'Barwert der wachsenden ewigen Rente',
							value,
							mistakes: [
								{ value: first / rate, note: 'That is without growth.' },
								{ value: first / (rate + growth), note: 'Growth makes it worth more. Subtract g.' },
								{
									value: value * (1 + growth),
									note: 'The first payment is given, it doesn’t have to grow.'
								}
							]
						})
					],
					hint,
					explanation: [
						`V_{0} = ${short(first)} / (${short(rate)} − ${short(growth)}) = ${euro(value)} (Gordon growth model).`
					]
				};
			if (difficulty === 'medium') {
				const price = Math.round(value / 100) * 100;
				const implied = first / price + growth;
				return {
					question: `A share of a forest costs ${euro(price)}. It brings ${euro(first)} in one year, and the payments grow by ${percent(growth)} per year forever. Which yearly return does this price imply?`,
					fields: [
						rateField({
							id: 'rate',
							label: 'Return in %',
							german: 'Implizite Rendite',
							value: implied,
							mistakes: [
								{ value: first / price, note: 'Growth is part of the return.' },
								{
									value: (first * (1 + growth)) / price + growth,
									note: 'The first payment is given, it doesn’t have to grow.'
								}
							]
						})
					],
					hint: formula('i = CF_{1} / V_{0} + g'),
					explanation: [
						`Solve V_{0} = CF_{1} / (i − g) for i: ${short(first)} / ${short(price)} + ${short(growth)} = ${percent(implied, 2)}.`
					]
				};
			}
			const years = 2;
			const early = [int(rng, 5, 30) * 20, int(rng, 5, 30) * 20];
			const total = netPresentValue(rate, [0, ...early]) + value / (1 + rate) ** years;
			return {
				question: `A start-up pays ${euro(early[0])} at t = 1 and ${euro(early[1])} at t = 2. At t = 3, it pays ${euro(first)}, which then grows by ${percent(growth)} per year forever. What is all of it worth at ${percent(rate)}?`,
				fields: [
					euroField({
						id: 'value',
						label: 'Present value in €',
						german: 'Barwert mit Restwert (Terminal Value)',
						value: total,
						mistakes: [
							{
								value: netPresentValue(rate, [0, ...early]) + value / (1 + rate) ** 3,
								note: 'The formula gives the value one year before the first payment, at t = 2.'
							},
							{
								value: netPresentValue(rate, [0, ...early]) + value,
								note: 'The terminal value has to be discounted.'
							}
						]
					})
				],
				hint,
				explanation: [
					`At t = 2, the growing payments are worth ${short(first)} / (${short(rate)} − ${short(growth)}) = ${euro(value)}.`,
					`Discounted together with the first two payments: ${short(early[0])} / ${short(1 + rate)} + (${short(early[1])} + ${short(value, 2)}) / ${short(1 + rate)}² = ${euro(total)}.`
				]
			};
		},

		irr(rng, difficulty) {
			const price = int(rng, 11, 86) * 100;
			const hint = formula(
				'C_{0}(r) = 0',
				'Two payments: r = (CF_{n} / I_{0})^{1/n} − 1',
				'Three payments: I_{0} · q² − CF_{1} · q − CF_{2} = 0, r = q − 1'
			);
			if (difficulty === 'easy') {
				const years = int(rng, 2, 9);
				const end = Math.round((price * (1 + step(rng, 0.021, 0.119, 0.007)) ** years) / 10) * 10;
				const rate = (end / price) ** (1 / years) - 1;
				return {
					question: `You buy a painting for ${euro(price)} and sell it for ${euro(end)} after ${years} years. What is the internal rate of return?`,
					fields: [
						rateField({
							id: 'rate',
							label: 'Internal rate of return in %',
							german: 'Interner Zinsfuß',
							value: rate,
							mistakes: [
								{ value: end / price - 1, note: 'That is the return for the whole time.' },
								{ value: (end / price - 1) / years, note: 'That ignores compound interest.' }
							]
						})
					],
					hint,
					explanation: [
						`r = (${short(end)} / ${short(price)})^{1/${years}} − 1 = ${percent(rate, 2)}.`
					]
				};
			}
			if (difficulty === 'medium') {
				const target = step(rng, 0.04, 0.16, 0.01);
				const first = Math.round((price * int(rng, 25, 58)) / 1000) * 10;
				const second = Math.round((price * (1 + target) ** 2 - first * (1 + target)) / 10) * 10;
				const rate = positiveRoot(first / price, second / price) - 1;
				const required = Math.round(rate * 100) / 100 + pick(rng, [-0.015, 0.015]);
				return {
					question: `What is the internal rate of return of this investment, and is it worth it at a discount rate of ${percent(required)}?`,
					givenTables: [flowTable([{ name: 'Cash flow in €', flows: [-price, first, second] }])],
					fields: [
						rateField({
							id: 'rate',
							label: 'Internal rate of return in %',
							german: 'Interner Zinsfuß',
							value: rate,
							mistakes: [
								{
									value: (first + second) / price - 1,
									note: 'That is the return for both years together.'
								},
								{
									value: ((first + second) / price) ** 0.5 - 1,
									note: 'The first payment comes earlier than the second one.'
								}
							]
						}),
						{
							id: 'worth',
							label: 'Worth it',
							german: 'Vorteilhaft',
							format: choice(['Yes', 'No']),
							answer: rate > required ? 'Yes' : 'No'
						}
					],
					hint,
					explanation: [
						`With q = 1 + r: q² − ${short(first / price, 5)} · q − ${short(second / price, 5)} = 0.`,
						`q = ${short(first / price / 2, 5)} + √(${short(first / price / 2, 5)}² + ${short(second / price, 5)}) = ${show(1 + rate, 5)}. The other solution is negative.`,
						`r = ${percent(rate, 2)}, ${rate > required ? 'above' : 'below'} the ${percent(required)} of the capital market.`
					]
				};
			}
			const flows = randomFlows(rng, 4, step(rng, 0.05, 0.13, 0.01), price);
			const exact = internalRate(flows);
			const low = Math.floor(exact * 100) / 100;
			const high = low + 0.01;
			const [above, below] = [netPresentValue(low, flows), netPresentValue(high, flows)];
			return {
				question: `The internal rate of return is between ${percent(low)} and ${percent(high)}. Calculate the net present values for both, and estimate the rate by linear interpolation.`,
				givenTables: [flowTable([{ name: 'Cash flow in €', flows }])],
				fields: [
					euroField({
						id: 'low',
						label: `NPV at ${percent(low)} in €`,
						german: 'Kapitalwert',
						value: above,
						scale: price
					}),
					euroField({
						id: 'high',
						label: `NPV at ${percent(high)} in €`,
						german: 'Kapitalwert',
						value: below,
						scale: price
					}),
					rateField({
						id: 'rate',
						label: 'Internal rate of return in %',
						german: 'Interner Zinsfuß',
						value: exact,
						// The estimate differs a little from the exact rate.
						scale: 20
					})
				],
				hint: formula('r ≈ i_{1} + C_{1} / (C_{1} − C_{2}) · (i_{2} − i_{1})'),
				explanation: [
					`C_{0}(${percent(low)}) = ${euro(above)}, C_{0}(${percent(high)}) = ${euro(below)}.`,
					`r ≈ ${percent(low)} + ${show(above)} / (${show(above)} − (${show(below)})) · 1% = ${percent(low + (0.01 * above) / (above - below), 2)}.`,
					`The exact value is ${percent(exact, 3)}. The curve is slightly bent, so the estimate is a tiny bit too high.`
				]
			};
		},

		'irr-count'(rng, difficulty) {
			const count = { easy: 4, medium: 5, hard: 6 }[difficulty];
			const wanted =
				difficulty === 'easy' ? int(rng, 0, 1) : int(rng, 1, difficulty === 'hard' ? 4 : 3);
			let sign = -1;
			const breaks = new Set<number>();
			while (breaks.size < wanted) breaks.add(int(rng, 1, count - 1));
			const flows = Array.from({ length: count }, (_, t) => {
				if (breaks.has(t)) sign = -sign;
				return sign * int(rng, 2, 48) * 10;
			});
			const changes = signChanges(flows);
			const isRegular = changes === 1;
			const sum = flows.reduce((a, b) => a + b, 0);
			const possible = Array.from(
				{ length: Math.floor(changes / 2) + 1 },
				(_, k) => changes - 2 * k
			)
				.reverse()
				.join(' or ');
			const isPositive = isRegular && sum > 0;
			return {
				question: `How often does the sign change in this series of payments, and how many internal rates of return above −100% can it have by Descartes’ rule?${difficulty === 'easy' ? '' : ' Is it a normal investment (one payment out or more, then only payments in) whose internal rate has to be positive?'}`,
				givenTables: [flowTable([{ name: 'Cash flow in €', flows }])],
				fields: [
					numberField({
						id: 'changes',
						label: 'Changes of the sign',
						german: 'Vorzeichenwechsel',
						value: changes,
						exact: true
					}),
					{
						id: 'possible',
						label: 'Possible numbers',
						german: 'Mögliche Anzahl',
						format: choice(['0', '1', '0 or 2', '1 or 3', '0 or 2 or 4']),
						answer: possible
					},
					...(difficulty === 'easy'
						? []
						: [
								{
									id: 'positive',
									label: 'Normal, with a positive rate',
									german: 'Normalinvestition mit positivem Zins',
									format: choice(['Yes', 'No']),
									answer: isPositive ? 'Yes' : 'No'
								}
							])
				],
				hint: formula('Number of rates: sign changes, or fewer by an even number'),
				explanation: [
					`The sign changes ${changes === 1 ? 'once' : `${changes} times`}, so there can be ${possible}.`,
					isRegular
						? `One change means exactly one solution (Normalinvestition). It is ${sum > 0 ? 'positive' : 'not positive'}, as all payments add up to ${euro(sum)}.`
						: changes === 0
							? 'Without a change, the net present value never becomes zero.'
							: 'With more than one change, there may be several or no solutions, so the internal rate isn’t a reliable rule.'
				]
			};
		},

		chart(rng, difficulty) {
			// A is B plus a difference investment, whose internal rate is where the curves cross.
			const crossing = int(rng, 3, 7);
			const rateB = crossing + int(rng, 3, 5);
			const amount = int(rng, 4, 9) * 100;
			const flowsB = [-amount, amount * (1 + rateB / 100), 0, 0];
			const more = amount * pick(rng, [0.6, 0.8]);
			const flowsA = flowsB.map(
				(flow, t) => flow + (t === 0 ? -more : t === 3 ? more * (1 + crossing / 100) ** 3 : 0)
			);
			const curve = (flows: number[]) =>
				Array.from({ length: 13 }, (_, i) => [i, netPresentValue(i / 100, flows)] as const);
			const figure = (names: ('A' | 'B')[]): FinanceVisual => ({
				type: 'chart',
				series: names.map((name) => ({
					name: `Project ${name}`,
					points: curve(name === 'A' ? flowsA : flowsB)
				})),
				xLabel: 'Discount rate in %',
				yLabel: 'Net present value in €',
				xStep: 1,
				yStep: 20
			});
			const rate = int(rng, 1, 11);
			if (difficulty === 'easy') {
				const asked = rate === rateB ? rate + 1 : rate;
				return {
					question: `The curve shows the net present value of a project. What is its internal rate of return, and is the project worth it at ${asked}%?`,
					figure: figure(['B']),
					fields: [
						numberField({
							id: 'irr',
							label: 'Internal rate in %',
							german: 'Interner Zinsfuß',
							value: rateB,
							exact: true
						}),
						{
							id: 'worth',
							label: 'Worth it',
							german: 'Vorteilhaft',
							format: choice(['Yes', 'No']),
							answer: asked < rateB ? 'Yes' : 'No'
						}
					],
					explanation: [
						`The curve crosses zero at ${rateB}%.`,
						'To the left of it, the net present value is positive: it falls as the rate rises, because the payments in come after the payment out.'
					]
				};
			}
			const asked = rate === crossing ? rate + 1 : Math.min(rate, crossing + 2);
			return {
				question:
					difficulty === 'medium'
						? `Only one of the projects is possible. At which discount rate are both equally good, and which one is better at ${asked}%?`
						: `Only one of the projects is possible. What is the internal rate of the difference investment A − B, which project does the higher internal rate favor, and which one is really better at ${asked}%?`,
				figure: figure(['A', 'B']),
				fields: [
					numberField({
						id: 'crossing',
						label: difficulty === 'medium' ? 'Rate in %' : 'Internal rate of A − B in %',
						german:
							difficulty === 'medium'
								? 'Schnittpunkt'
								: 'Interner Zinsfuß der Differenzinvestition',
						value: crossing,
						exact: true,
						mistakes: [
							{
								value: rateB,
								note: 'There, B is worth zero. Look for the point where both curves cross.'
							}
						]
					}),
					...(difficulty === 'medium'
						? []
						: [
								{
									id: 'irr',
									label: 'Higher internal rate',
									german: 'Höherer interner Zinsfuß',
									format: choice(['A', 'B']),
									answer: 'B'
								}
							]),
					{
						id: 'better',
						label: `Better at ${asked}%`,
						german: 'Vorteilhaft',
						format: choice(['A', 'B']),
						answer: asked < crossing ? 'A' : 'B'
					}
				],
				explanation: [
					`The curves cross at ${crossing}%. The net present value of the difference A − B is zero there, so it is the internal rate of the difference investment.`,
					`Below ${crossing}%, A has the higher net present value, above it B.`,
					'B crosses zero further to the right, so it always has the higher internal rate. This rate ignores that A uses more money, so the net present value decides.'
				]
			};
		},

		rate(rng, difficulty) {
			const equity = int(rng, 6, 34) * 5000;
			const debt = int(rng, 6, 34) * 5000;
			const [lending, borrowing] = [step(rng, 0.015, 0.045, 0.005), step(rng, 0.055, 0.095, 0.005)];
			const wacc = (equity * lending + debt * borrowing) / (equity + debt);
			if (difficulty === 'easy') {
				const isOwn = rng() < 0.5;
				return {
					question: `A bank pays you ${percent(lending)} on deposits and charges ${percent(borrowing)} for loans. You pay for an investment entirely with ${isOwn ? 'money from your account' : 'a loan'}. Which discount rate fits?`,
					fields: [
						rateField({
							id: 'rate',
							label: 'Discount rate in %',
							german: 'Kalkulationszins',
							value: isOwn ? lending : borrowing,
							mistakes: [
								{
									value: isOwn ? borrowing : lending,
									note: 'Which interest do you lose or pay because of the investment?'
								}
							]
						})
					],
					explanation: [
						isOwn
							? `Your money would have earned ${percent(lending)}. This lost interest is the opportunity cost (Opportunitätskosten).`
							: `The investment has to earn at least the ${percent(borrowing)} that the loan costs (Finanzierungskosten).`
					]
				};
			}
			const weighted = rateField({
				id: 'rate',
				label: 'Discount rate in %',
				german: 'Gewichtete Kapitalkosten (WACC)',
				value: wacc,
				mistakes: [
					{ value: (lending + borrowing) / 2, note: 'Weight the rates with the amounts.' },
					{
						value: (debt * lending + equity * borrowing) / (equity + debt),
						note: 'You swapped the weights.'
					}
				]
			});
			const hint = formula('WACC = EK / GK · r_{EK} + FK / GK · r_{FK}');
			const steps = `(${short(equity)} · ${percent(lending)} + ${short(debt)} · ${percent(borrowing)}) / ${short(equity + debt)} = ${percent(wacc, 2)}.`;
			if (difficulty === 'medium')
				return {
					question: `A project is paid with ${euro(equity)} of the owners’ money, which would otherwise earn ${percent(lending)}, and a loan of ${euro(debt)} at ${percent(borrowing)}. Which discount rate covers both?`,
					fields: [weighted],
					hint,
					explanation: [steps]
				};
			const years = int(rng, 2, 5);
			const cost = equity + debt;
			const back =
				Math.round((cost * (1 + wacc + pick(rng, [-0.012, 0.015])) ** years) / 100) * 100;
			const value = back / (1 + wacc) ** years - cost;
			return {
				question: `A project is paid with ${euro(equity)} of the owners’ money, which would otherwise earn ${percent(lending)}, and a loan of ${euro(debt)} at ${percent(borrowing)}. It pays back ${euro(back)} once, after ${years} years. What are the average cost of capital and the net present value?`,
				fields: [
					weighted,
					euroField({
						id: 'npv',
						label: 'Net present value in €',
						german: 'Kapitalwert',
						value,
						scale: cost * 2,
						mistakes: [
							{
								value: back / (1 + borrowing) ** years - cost,
								note: 'Only a part is financed with the loan.'
							},
							{
								value: back / (1 + lending) ** years - cost,
								note: 'Only a part is financed with own money.'
							}
						]
					})
				],
				hint,
				explanation: [
					steps,
					`C_{0} = ${short(back)} / ${short(1 + wacc, 6)}^{${years}} − ${short(cost)} = ${euro(value)}.`
				]
			};
		},

		...quizGenerators<'reasons'>({
			reasons: {
				easy: [
					{
						text: 'A project has a net present value of exactly zero. What does that mean?',
						answer: 'It earns exactly the discount rate',
						wrong: [
							'It doesn’t earn anything',
							'You lose the money you invested',
							'Payments in and out are the same'
						],
						why: 'You get back your money with the interest of the capital market. So you are indifferent between both.'
					},
					{
						text: 'The internal rate of return is 9%, the discount rate 6%. The project has one payment out, followed by payments in. What is true?',
						correct: ['The net present value is positive', 'The project is worth it'],
						wrong: ['The net present value is 3%', 'The net present value at 9% is positive'],
						why: 'At the internal rate, the net present value is zero. Below it, it is positive for such a normal investment.'
					},
					{
						text: 'What do dynamic methods take into account that static ones ignore?',
						answer: 'The time at which payments happen',
						wrong: ['The price of the investment', 'The residual value', 'The length of use'],
						why: 'They discount all payments to the same time. One euro today is worth more than one in a year.'
					}
				],
				medium: [
					{
						text: 'The discount rate gets extremely high. What does the net present value of a normal investment get closer to?',
						answer: 'The payment out at t = 0',
						wrong: ['Zero', 'The sum of all payments', 'The last payment'],
						why: 'All later payments are discounted to almost nothing. Only −I_{0} is left.'
					},
					{
						text: 'All payments of a project are multiplied by 3. What is true?',
						correct: [
							'The net present value is three times as high',
							'The internal rate stays the same'
						],
						wrong: [
							'The internal rate is three times as high',
							'The net present value stays the same'
						],
						why: 'The internal rate only depends on the ratio of the payments. That is why it says nothing about the size of the gain.'
					},
					{
						text: 'You use a discount rate that is too high. What may go wrong?',
						answer: 'You reject projects that are worth it',
						wrong: [
							'You accept projects that lose money',
							'You overestimate the later payments',
							'Nothing, high rates are always safe'
						],
						why: 'The net present values come out too low. With a rate that is too low, you would accept bad projects.'
					}
				],
				hard: [
					{
						text: 'Which investment assumption is hidden in the internal rate of return?',
						answer: 'Payments in earn the internal rate until the end',
						wrong: [
							'Payments in earn the market rate until the end',
							'Payments in are spent at once',
							'Payments in repay the loan of the project'
						],
						why: 'This Wiederanlageprämisse is often unrealistic for high rates. The net present value assumes the discount rate instead.'
					},
					{
						text: 'Two exclusive projects are ranked differently by net present value and internal rate. What helps?',
						correct: [
							'Follow the net present value',
							'Compare the internal rate of the difference investment with the discount rate'
						],
						wrong: ['Follow the higher internal rate', 'Take the average of both rankings'],
						why: 'If the difference investment earns more than the discount rate, the larger project is better. That always agrees with the net present values.'
					},
					{
						text: 'When does a normal investment certainly have a positive internal rate?',
						answer: 'If the payments in add up to more than the payments out',
						wrong: [
							'If the sign of the payments changes at least twice',
							'If the discount rate is positive',
							'If the last payment is the largest one'
						],
						why: 'At a rate of 0%, the net present value is the plain sum. If it is positive, the falling curve crosses zero at a positive rate.'
					}
				]
			}
		})
	}
};
