import {
	euro,
	euroField,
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
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

export interface Machine {
	price: number;
	/** Value at the end. */
	rest: number;
	years: number;
	/** Per year, without depreciation and interest. */
	fixed: number;
	/** Variable cost per unit. */
	unit: number;
}

/** Yearly averages, as static methods use them. */
export function averages({ price, rest, years, fixed, unit }: Machine, rate: number, volume = 0) {
	const depreciation = (price - rest) / years;
	const capital = (price + rest) / 2;
	const interest = capital * rate;
	const fixedCost = depreciation + interest + fixed;
	return { depreciation, capital, interest, fixedCost, cost: fixedCost + unit * volume };
}

function randomMachine(rng: Rng, scale = 1): Machine {
	const years = int(rng, 4, 9);
	const rest = int(rng, 2, 14) * 500 * scale;
	return {
		years,
		rest,
		price: rest + years * int(rng, 7, 36) * 500 * scale,
		fixed: int(rng, 11, 68) * 100 * scale,
		unit: step(rng, 0.8, 6.4, 0.2)
	};
}

const costHint = formula(
	'Depreciation: (I_{0} − L_{n}) / n',
	'Average capital: (I_{0} + L_{n}) / 2',
	'Interest: i · average capital'
);

const describe = (machine: Machine) => [
	short(machine.price),
	short(machine.rest),
	String(machine.years),
	short(machine.fixed)
];
const properties = [
	'Price in €',
	'Residual value in €',
	'Years of use',
	'Other fixed costs per year in €'
];

const methods = [
	'Cost comparison',
	'Profit comparison',
	'Profitability comparison',
	'Payback comparison'
] as const;

type Kind = 'averages' | 'costs' | 'profit' | 'payback' | 'reverse' | 'methods' | 'reasons';

export const staticInvestmentTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'static-investment',
	kinds: {
		averages: 'Depreciation and average capital',
		costs: 'Cost comparison',
		profit: 'Profit and profitability',
		payback: 'Static payback time',
		reverse: 'Work backwards',
		methods: 'Choose the method',
		reasons: 'Reasons and decisions'
	},
	difficulties: {
		easy: 'One investment',
		medium: 'Two alternatives',
		hard: 'Critical values and traps'
	},
	targetSeconds: {
		averages: 60,
		costs: 100,
		profit: 90,
		payback: 70,
		reverse: 80,
		methods: 30,
		reasons: 25
	},
	generators: {
		averages(rng, difficulty) {
			const machine = randomMachine(rng);
			const { price, rest, years } = machine;
			const rate = step(rng, 0.03, 0.09, 0.005);
			const { depreciation, capital, interest } = averages(machine, rate);
			const depreciationField = euroField({
				id: 'depreciation',
				label: 'Depreciation per year in €',
				german: 'Abschreibung (AfA)',
				value: depreciation,
				mistakes: [
					{ value: price / years, note: 'The residual value isn’t lost. Subtract it.' },
					{ value: (price + rest) / years, note: 'Subtract the residual value.' }
				]
			});
			const interestField = euroField({
				id: 'interest',
				label: 'Imputed interest per year in €',
				german: 'Kalkulatorische Zinsen',
				value: interest,
				mistakes: [
					{ value: price * rate, note: 'Only the average capital is tied up.' },
					{
						value: ((price - rest) / 2) * rate,
						note: 'The residual value is tied up all the time. Add it to the price.'
					}
				]
			});
			const steps = [
				`Depreciation: (${short(price)} − ${short(rest)}) / ${years} = ${euro(depreciation)}.`,
				`On average, (${short(price)} + ${short(rest)}) / 2 = ${euro(capital)} are tied up, which costs ${percent(rate)} of interest: ${euro(interest)}.`
			];
			if (difficulty === 'easy')
				return {
					question: `A machine costs ${euro(price)} and can be sold for ${euro(rest)} after ${years} years. The value falls evenly, and the imputed rate is ${percent(rate)}. What are the yearly depreciation and interest?`,
					fields: [depreciationField, interestField],
					hint: costHint,
					explanation: steps
				};
			const extra = int(rng, 3, 9) * 400;
			const setup = int(rng, 4, 12) * 250;
			const total = price + setup;
			const real = averages({ ...machine, price: total }, rate);
			if (difficulty === 'medium')
				return {
					question: `A press costs ${euro(price)}, and delivery and installation another ${euro(setup)}. After ${years} years, it is sold for ${euro(rest)}. The imputed rate is ${percent(rate)}. How high are the average capital and the capital costs per year?`,
					fields: [
						euroField({
							id: 'capital',
							label: 'Average capital in €',
							german: 'Durchschnittlich gebundenes Kapital',
							value: real.capital,
							mistakes: [
								{ value: capital, note: 'Delivery and installation are part of the investment.' },
								{ value: (total - rest) / 2, note: 'The residual value is tied up all the time.' },
								{ value: total / 2, note: 'The residual value is missing.' }
							]
						}),
						euroField({
							id: 'costs',
							label: 'Capital costs per year in €',
							german: 'Kapitalkosten (AfA und Zinsen)',
							value: real.depreciation + real.interest,
							mistakes: [
								{ value: real.interest, note: 'Depreciation is part of the capital costs.' },
								{ value: real.depreciation, note: 'The interest is missing.' },
								{ value: depreciation + interest, note: 'Delivery and installation are missing.' }
							]
						})
					],
					hint: costHint,
					explanation: [
						`Everything needed to use the press belongs to I_{0}: ${euro(total)}.`,
						`Average capital: (${short(total)} + ${short(rest)}) / 2 = ${euro(real.capital)}.`,
						`Capital costs: (${short(total)} − ${short(rest)}) / ${years} + ${short(rate)} · ${short(real.capital)} = ${euro(real.depreciation + real.interest)}.`
					]
				};
			const removal = averages({ ...machine, price: total, rest: rest - extra }, rate);
			return {
				question: `A kiln costs ${euro(price)} plus ${euro(setup)} for the installation. After ${years} years, a buyer pays ${euro(rest)}, but taking it down costs ${euro(extra)}. The imputed rate is ${percent(rate)}. How high are depreciation and interest per year?`,
				fields: [
					euroField({
						id: 'depreciation',
						label: 'Depreciation per year in €',
						german: 'Abschreibung (AfA)',
						value: removal.depreciation,
						mistakes: [
							{ value: real.depreciation, note: 'The costs of removal reduce the residual value.' },
							{ value: depreciation, note: 'Installation and removal are missing.' }
						]
					}),
					euroField({
						id: 'interest',
						label: 'Interest per year in €',
						german: 'Kalkulatorische Zinsen',
						value: removal.interest,
						mistakes: [
							{ value: real.interest, note: 'The costs of removal reduce the residual value.' },
							{ value: total * rate, note: 'Only the average capital is tied up.' }
						]
					})
				],
				hint: costHint,
				explanation: [
					`I_{0} = ${euro(total)}, and the net residual value is ${short(rest)} − ${short(extra)} = ${euro(rest - extra)}.${rest < extra ? ' It is negative, so more than the price has to be written off.' : ''}`,
					`Depreciation: ${euro(total - rest + extra)} / ${years} = ${euro(removal.depreciation)}.`,
					`Interest: ${short(rate)} · ${short((total + rest - extra) / 2)} = ${euro(removal.interest)}.`
				]
			};
		},

		costs(rng, difficulty) {
			const rate = step(rng, 0.03, 0.09, 0.01);
			const a = randomMachine(rng);
			const volume = int(rng, 24, 96) * 100;
			if (difficulty === 'easy') {
				const { depreciation, interest, cost, fixedCost } = averages(a, rate, volume);
				return {
					question: `A machine makes ${short(volume)} pieces per year. Material and energy cost ${euro(a.unit)} per piece. The imputed rate is ${percent(rate)}. How high are the yearly costs, and the costs per piece?`,
					givenTables: [
						{ head: ['', 'Machine'], rows: describe(a).map((value, i) => [properties[i], value]) }
					],
					fields: [
						euroField({
							id: 'cost',
							label: 'Costs per year in €',
							german: 'Durchschnittliche Kosten',
							value: cost,
							mistakes: [
								{ value: cost - interest, note: 'The interest is missing.' },
								{ value: cost - depreciation, note: 'Depreciation is missing.' },
								{ value: fixedCost, note: 'The variable costs are missing.' }
							]
						}),
						euroField({
							id: 'unit',
							label: 'Costs per piece in €',
							german: 'Stückkosten',
							value: cost / volume,
							mistakes: [{ value: fixedCost / volume, note: 'The variable costs are missing.' }]
						})
					],
					hint: costHint,
					explanation: [
						`Depreciation ${euro(depreciation)} + interest ${euro(interest)} + other fixed costs ${euro(a.fixed)} = ${euro(fixedCost)}.`,
						`Variable costs: ${short(volume)} · ${short(a.unit)} = ${euro(a.unit * volume)}. Together: ${euro(cost)}.`,
						`Per piece: ${euro(cost / volume)}.`
					]
				};
			}
			// B has higher fixed and lower variable costs, so there is a critical volume.
			const critical = int(rng, 21, 79) * 100;
			const saving = pick(rng, [0.2, 0.4, 0.6]);
			const costA = averages(a, rate);
			const b: Machine = {
				...a,
				price: a.price + a.years * int(rng, 2, 8) * 250,
				unit: Number((a.unit - saving).toFixed(2))
			};
			b.fixed = Math.round(
				costA.fixedCost + critical * saving - averages({ ...b, fixed: 0 }, rate).fixedCost
			);
			if (b.fixed < 100) {
				const more = Math.ceil((100 - b.fixed) / 100) * 100;
				a.fixed += more;
				b.fixed += more;
			}
			const table = {
				head: ['', 'A', 'B'],
				rows: [
					...describe(a).map((value, i) => [properties[i], value, describe(b)[i]]),
					['Variable costs per piece in €', show(a.unit), show(b.unit)]
				]
			};
			const [fixedA, fixedB] = [averages(a, rate).fixedCost, averages(b, rate).fixedCost];
			const limit = (fixedB - fixedA) / (a.unit - b.unit);
			if (difficulty === 'medium') {
				const amount = Math.abs(volume - limit) < 400 ? volume + 1000 : volume;
				const [totalA, totalB] = [fixedA + a.unit * amount, fixedB + b.unit * amount];
				return {
					question: `Both machines make ${short(amount)} pieces per year. The imputed rate is ${percent(rate)}. Compare their yearly costs.`,
					givenTables: [table],
					fields: [
						euroField({
							id: 'a',
							label: 'Costs of A in €',
							value: totalA,
							mistakes: [{ value: fixedA, note: 'The variable costs are missing.' }]
						}),
						euroField({
							id: 'b',
							label: 'Costs of B in €',
							value: totalB,
							mistakes: [{ value: fixedB, note: 'The variable costs are missing.' }]
						}),
						{
							id: 'better',
							label: 'Better choice',
							format: choice(['A', 'B']),
							answer: totalA < totalB ? 'A' : 'B'
						}
					],
					hint: costHint,
					explanation: [
						`A: ${euro(fixedA)} of fixed costs + ${short(amount)} · ${show(a.unit)} = ${euro(totalA)}.`,
						`B: ${euro(fixedB)} of fixed costs + ${short(amount)} · ${show(b.unit)} = ${euro(totalB)}.`,
						'This comparison needs the same volume, quality and price of the products.'
					]
				};
			}
			return {
				question: `From how many pieces per year on is machine B cheaper than A? The imputed rate is ${percent(rate)}. Give the critical volume and the costs of both there.`,
				givenTables: [table],
				fields: [
					numberField({
						id: 'critical',
						label: 'Critical volume in pieces',
						german: 'Kritische Menge',
						value: limit,
						decimals: 0,
						mistakes: [
							{
								value: (b.fixed - a.fixed) / (a.unit - b.unit),
								note: 'Depreciation and interest are fixed costs, too.'
							}
						]
					}),
					euroField({
						id: 'cost',
						label: 'Costs per year at this volume in €',
						value: fixedA + a.unit * limit,
						mistakes: [{ value: fixedA, note: 'The variable costs are missing.' }]
					})
				],
				hint: formula('x = (fixed costs of B − fixed costs of A) / (k_{A} − k_{B})'),
				explanation: [
					`Fixed costs with depreciation and interest: A ${euro(fixedA)}, B ${euro(fixedB)}.`,
					`B saves ${show(a.unit - b.unit)} € per piece, so it takes ${short(fixedB - fixedA, 2)} / ${show(a.unit - b.unit)} = ${show(limit, 0)} pieces.`,
					`Both cost ${euro(fixedA + a.unit * limit)} there.`
				]
			};
		},

		profit(rng, difficulty) {
			const rate = step(rng, 0.03, 0.09, 0.01);
			const machine = randomMachine(rng);
			const { depreciation, capital, interest, fixedCost } = averages(machine, rate);
			const revenue = Math.round((fixedCost * int(rng, 112, 145)) / 1e4) * 100;
			const profit = revenue - fixedCost;
			const hint = formula(
				'Profit: revenue − depreciation − interest − other costs',
				'Profitability: average profit / average capital'
			);
			const given = {
				head: ['', 'Investment'],
				rows: [
					...describe(machine).map((value, i) => [properties[i], value]),
					['Revenue per year in €', short(revenue)]
				]
			};
			if (difficulty === 'easy')
				return {
					question: `The imputed rate is ${percent(rate)}. What is the average profit per year after interest?`,
					givenTables: [given],
					fields: [
						euroField({
							id: 'profit',
							label: 'Profit per year in €',
							german: 'Durchschnittlicher Gewinn',
							value: profit,
							scale: revenue / 5,
							mistakes: [
								{ value: profit + interest, note: 'That is before the imputed interest.' },
								{ value: profit + depreciation, note: 'Depreciation is missing.' },
								{ value: revenue - machine.fixed, note: 'Depreciation and interest are missing.' }
							]
						})
					],
					hint,
					explanation: [
						`Depreciation ${euro(depreciation)}, interest ${euro(interest)}.`,
						`${short(revenue)} − ${short(machine.fixed)} − ${short(depreciation, 2)} − ${short(interest, 2)} = ${euro(profit)}.`
					]
				};
			const gross = profit + interest;
			if (difficulty === 'medium')
				return {
					question: `The imputed rate is ${percent(rate)}. How high is the profitability, once with the profit before interest (gross) and once after interest (net)?`,
					givenTables: [given],
					fields: [
						rateField({
							id: 'gross',
							label: 'Gross profitability in %',
							german: 'Bruttorentabilität',
							value: gross / capital,
							mistakes: [
								{
									value: gross / machine.price,
									note: 'Divide by the average capital, not by the price.'
								},
								{ value: profit / capital, note: 'That is after interest.' }
							]
						}),
						rateField({
							id: 'net',
							label: 'Net profitability in %',
							german: 'Nettorentabilität',
							value: profit / capital,
							mistakes: [
								{
									value: profit / machine.price,
									note: 'Divide by the average capital, not by the price.'
								},
								{ value: gross / capital, note: 'That is before interest.' }
							]
						})
					],
					hint,
					explanation: [
						`Average capital: ${euro(capital)}. Profit before interest: ${euro(gross)}, after interest: ${euro(profit)}.`,
						`Gross: ${percent(gross / capital, 2)}, net: ${percent(profit / capital, 2)}.`,
						`The difference is exactly the imputed rate of ${percent(rate)}. So a gross value has to be compared with this rate, and a net value with zero.`
					]
				};
			const target = profit / capital + step(rng, 0.02, 0.06, 0.01);
			const more = target * capital - profit;
			const pieces = int(rng, 8, 40) * 50;
			return {
				question: `The imputed rate is ${percent(rate)}. The net profitability should be ${percent(target, 2)}. By how much does the yearly profit have to rise, and by how much the price, if ${short(pieces)} pieces are sold per year?`,
				givenTables: [given],
				fields: [
					euroField({
						id: 'more',
						label: 'Additional profit per year in €',
						german: 'Nötige Gewinnsteigerung',
						value: more,
						scale: target * capital,
						mistakes: [
							{ value: target * capital, note: 'That is the whole profit you need.' },
							{ value: target * capital - gross, note: 'Use the profit after interest.' }
						]
					}),
					euroField({
						id: 'price',
						label: 'Higher price per piece in €',
						german: 'Preiserhöhung',
						value: more / pieces,
						scale: (target * capital) / pieces,
						mistakes: []
					})
				],
				hint,
				explanation: [
					`At the moment, the profit is ${euro(profit)} on ${euro(capital)} of average capital.`,
					`Needed: ${percent(target, 2)} · ${short(capital)} = ${euro(target * capital)}, which is ${euro(more)} more.`,
					`Per piece: ${euro(more / pieces)}.`
				]
			};
		},

		payback(rng, difficulty) {
			const machine = randomMachine(rng);
			const { price, rest, years } = machine;
			const { depreciation } = averages(machine, 0);
			const profit = Math.round((depreciation * int(rng, 15, 85)) / 1e4) * 100 + 50;
			const time = (price - rest) / (profit + depreciation);
			const hint = formula(
				't_{A} = (I_{0} − L_{n}) / (average profit + depreciation)',
				'Profit + depreciation = average return flow'
			);
			const field = numberField({
				id: 'time',
				label: 'Payback time in years, two decimals',
				german: 'Amortisationsdauer',
				value: time,
				mistakes: [
					{
						value: price / (profit + depreciation),
						note: 'The residual value comes back anyway. Subtract it.'
					},
					{
						value: (price - rest) / profit,
						note: 'Depreciation isn’t paid out, so add it to the profit.'
					}
				]
			});
			if (difficulty === 'easy')
				return {
					question: `A greenhouse costs ${euro(price)}, is worth ${euro(rest)} after ${years} years and brings an average profit of ${euro(profit)} per year after depreciation. After how many years is the money back?`,
					fields: [field],
					hint,
					explanation: [
						`Depreciation: ${euro(depreciation)}. It is a cost, but no payment, so ${euro(profit + depreciation)} flow back each year.`,
						`t_{A} = ${short(price - rest)} / ${short(profit + depreciation, 2)} = ${show(time)} years.`
					]
				};
			if (difficulty === 'medium') {
				const limit = Math.round(time * 2) / 2 + pick(rng, [-0.75, 0.75]);
				return {
					question: `A greenhouse costs ${euro(price)}, is worth ${euro(rest)} after ${years} years and brings an average profit of ${euro(profit)} per year after depreciation. The company accepts at most ${show(limit)} years. What is the payback time, and is it accepted?`,
					fields: [
						field,
						{
							id: 'accepted',
							label: 'Accepted',
							german: 'Vorteilhaft',
							format: choice(['Yes', 'No']),
							answer: time <= limit ? 'Yes' : 'No'
						}
					],
					hint,
					explanation: [
						`t_{A} = ${short(price - rest)} / (${short(profit)} + ${short(depreciation, 2)}) = ${show(time)} years.`,
						`That is ${time <= limit ? 'at most' : 'more than'} ${show(limit)} years. What comes after that time isn’t considered, so the method is only about risk.`
					]
				};
			}
			const flows = Array.from({ length: 5 }, () => (price * int(rng, 18, 38)) / 100);
			let left = price;
			let full = 0;
			while (left > flows[full]) left -= flows[full++];
			const exact = full + left / flows[full];
			return {
				question: `${euro(price)} are invested in an online shop. The money doesn’t come back evenly. Add it up year by year: in which year is all of it back, and after how many years exactly, if it arrives evenly within a year?`,
				givenTables: [
					{
						head: ['Year', ...flows.map((_, index) => String(index + 1))],
						rows: [['Return flow in €', ...flows.map((flow) => short(flow))]]
					}
				],
				fields: [
					numberField({
						id: 'year',
						label: 'Year',
						german: 'Kumulationsrechnung',
						value: full + 1,
						exact: true,
						mistakes: [
							{ value: full, note: 'At the end of that year, some money is still missing.' }
						]
					}),
					numberField({
						id: 'exact',
						label: 'Payback time in years, two decimals',
						german: 'Amortisationsdauer',
						value: exact,
						mistakes: [
							{
								value: price / (flows.reduce((a, b) => a + b, 0) / 5),
								note: 'That is with the average of all years.'
							}
						]
					})
				],
				hint: formula('Years before + missing amount / return flow of the next year'),
				explanation: [
					`After ${full} years, ${euro(left)} are still missing. Year ${full + 1} brings ${euro(flows[full])}.`,
					`${full} + ${short(left, 2)} / ${short(flows[full], 2)} = ${show(exact)} years.`
				]
			};
		},

		reverse(rng, difficulty) {
			const machine = randomMachine(rng);
			const { price, rest, years } = machine;
			const rate = step(rng, 0.03, 0.09, 0.01);
			const { depreciation, capital, interest } = averages(machine, rate);
			if (difficulty === 'easy')
				return {
					question: `A machine loses ${euro(depreciation)} of its value every year and is sold for ${euro(rest)} after ${years} years. What did it cost?`,
					fields: [
						euroField({
							id: 'price',
							label: 'Price in €',
							german: 'Anschaffungskosten',
							value: price,
							mistakes: [
								{ value: depreciation * years, note: 'Add the residual value.' },
								{
									value: depreciation * years - rest,
									note: 'Add the residual value, don’t subtract it.'
								}
							]
						})
					],
					hint: costHint,
					explanation: [
						`I_{0} = ${short(depreciation, 2)} · ${years} + ${short(rest)} = ${euro(price)}.`
					]
				};
			if (difficulty === 'medium')
				return {
					question: `The imputed interest of a machine is ${euro(interest)} per year at ${percent(rate)}. Its residual value is ${euro(rest)} after ${years} years. What did it cost, and how high is the yearly depreciation?`,
					fields: [
						euroField({
							id: 'price',
							label: 'Price in €',
							german: 'Anschaffungskosten',
							value: price,
							mistakes: [
								{ value: capital, note: 'That is the average capital.' },
								{ value: 2 * capital, note: 'Subtract the residual value.' }
							]
						}),
						euroField({
							id: 'depreciation',
							label: 'Depreciation in €',
							german: 'Abschreibung',
							value: depreciation,
							mistakes: [{ value: price / years, note: 'Subtract the residual value first.' }]
						})
					],
					hint: costHint,
					explanation: [
						`Average capital: ${short(interest, 2)} / ${short(rate)} = ${euro(capital)}.`,
						`I_{0} = 2 · ${short(capital)} − ${short(rest)} = ${euro(price)}.`,
						`Depreciation: (${short(price)} − ${short(rest)}) / ${years} = ${euro(depreciation)}.`
					]
				};
			const profitability = step(rng, 0.08, 0.24, 0.02);
			const profit = capital * profitability;
			const time = (price - rest) / (profit + depreciation);
			return {
				question: `A workshop has an average profit of ${euro(profit)} per year, which is a profitability of ${percent(profitability)}. It is used for ${years} years and then worth ${euro(rest)}. How much was invested, and what is the static payback time?`,
				fields: [
					euroField({
						id: 'price',
						label: 'Investment in €',
						german: 'Investitionssumme',
						value: price,
						mistakes: [
							{ value: capital, note: 'That is the average capital.' },
							{ value: 2 * capital, note: 'Subtract the residual value.' }
						]
					}),
					numberField({
						id: 'time',
						label: 'Payback time in years, two decimals',
						german: 'Amortisationsdauer',
						value: time,
						mistakes: [
							{ value: 1 / profitability, note: 'Depreciation flows back as well.' },
							{ value: price / (profit + depreciation), note: 'Subtract the residual value.' }
						]
					})
				],
				hint: formula(
					'Profitability: average profit / average capital',
					't_{A} = (I_{0} − L_{n}) / (average profit + depreciation)'
				),
				explanation: [
					`Average capital: ${short(profit, 2)} / ${short(profitability)} = ${euro(capital)}, so I_{0} = 2 · ${short(capital)} − ${short(rest)} = ${euro(price)}.`,
					`Depreciation: ${euro(depreciation)}. t_{A} = ${short(price - rest)} / ${short(profit + depreciation, 2)} = ${show(time)} years.`
				]
			};
		},

		...quizGenerators<'methods'>({
			methods: {
				easy: [
					...classify('Which static method fits?', methods, [
						{
							text: 'Two printers make the same number of equal pages. Which one is cheaper?',
							answer: 'Cost comparison',
							why: 'Kostenvergleichsrechnung: Revenues are the same, so only costs matter.'
						},
						{
							text: 'Two ovens bake bread of different quality, which sells at different prices.',
							answer: 'Profit comparison',
							why: 'Gewinnvergleichsrechnung: Different revenues have to be part of the comparison.'
						},
						{
							text: 'After how many years is the money for a new roof earned back?',
							answer: 'Payback comparison',
							why: 'Amortisationsrechnung: It is about time, as a measure of risk.'
						},
						{
							text: 'Which project earns the most per euro of tied up capital?',
							answer: 'Profitability comparison',
							why: 'Rentabilitätsvergleichsrechnung: It relates the profit to the average capital.'
						}
					]),
					{
						text: 'Which static methods need the revenues?',
						correct: ['Profit comparison', 'Profitability comparison', 'Payback comparison'],
						wrong: ['Cost comparison'],
						why: 'Only the cost comparison (Kostenvergleichsrechnung) assumes that they are the same for all alternatives.'
					}
				],
				medium: [
					...classify('Which static method fits?', methods, [
						{
							text: 'Both projects earn €4,000 per year, but one needs three times as much money.',
							answer: 'Profitability comparison',
							why: 'Rentabilitätsvergleichsrechnung: The same profit is worth more if it takes less capital.'
						},
						{
							text: 'A company replaces a pump. The new ones all move the same amount of water.',
							answer: 'Cost comparison',
							why: 'Kostenvergleichsrechnung: Output and revenue don’t depend on the choice.'
						},
						{
							text: 'A company in an unstable market wants its money back within three years.',
							answer: 'Payback comparison',
							why: 'Amortisationsrechnung: The shorter the time, the lower the risk.'
						},
						{
							text: 'One machine makes more pieces than the other, and all of them can be sold.',
							answer: 'Profit comparison',
							why: 'Gewinnvergleichsrechnung: Costs alone would favor the smaller output.'
						}
					]),
					{
						text: 'Which static methods can also judge a single project on its own?',
						correct: ['Profit comparison', 'Profitability comparison', 'Payback comparison'],
						wrong: ['Cost comparison'],
						why: 'They compare it with zero profit, a minimum rate or a maximum time. Costs alone don’t tell whether a project is worth it.'
					}
				],
				hard: [
					...classify('Which static method fits?', methods, [
						{
							text: 'The method adds depreciation to the profit, as it isn’t a payment.',
							answer: 'Payback comparison',
							why: 'Amortisationsrechnung: Profit and depreciation together are the average return flow.'
						},
						{
							text: 'The method tells nothing about whether an investment is worth it on its own.',
							answer: 'Cost comparison',
							why: 'Kostenvergleichsrechnung: Without revenues, the cheapest one may still lose money.'
						},
						{
							text: 'A single project is worth it if the result is at least the required minimum rate.',
							answer: 'Profitability comparison',
							why: 'Rentabilitätsvergleichsrechnung: It is compared with a rate, not with zero.'
						},
						{
							text: 'A single project is worth it if the result is above zero.',
							answer: 'Profit comparison',
							why: 'Gewinnvergleichsrechnung: After imputed interest, any profit above zero is an advantage over the market.'
						},
						{
							text: 'The method ignores everything that happens after a certain point in time.',
							answer: 'Payback comparison',
							why: 'Amortisationsrechnung: High profits in later years don’t count.'
						}
					]),
					{
						text: 'Two projects need different amounts of money and run for different times. Which statements are true?',
						correct: [
							'The profitability comparison takes the amount into account',
							'The profit comparison ignores what the money left over earns'
						],
						wrong: [
							'The cost comparison takes the time into account',
							'The payback comparison picks the project with the highest profit'
						],
						why: 'Profits per year are only comparable if capital and term are similar, or if the difference is invested, too.'
					}
				]
			}
		}),

		...quizGenerators<'reasons'>({
			reasons: {
				easy: [
					{
						text: 'What makes a payment series an investment and not a financing?',
						answer: 'It starts with a payment out, followed by payments in',
						wrong: [
							'It starts with a payment in, followed by payments out',
							'It has more payments in than out',
							'It has a residual value at the end'
						],
						why: 'A loan is the other way round from the view of the borrower. For the bank, the same loan is an investment.'
					},
					{
						text: 'Which of these are investments in the financial sense (Finanzinvestitionen)?',
						correct: ['Buying shares', 'Buying bonds'],
						wrong: ['Buying a crane', 'Training the staff', 'Developing a new drug'],
						why: 'Cranes are tangible (Sachinvestition), training and research are intangible investments (immaterielle Investition).'
					},
					{
						text: 'An old lathe breaks down and is replaced by an equal one. What kind of investment is that?',
						answer: 'Replacement (Ersatzinvestition)',
						wrong: [
							'Expansion (Erweiterungsinvestition)',
							'Rationalization (Rationalisierungsinvestition)',
							'Founding (Gründungsinvestition)'
						],
						why: 'It only keeps the capacity. A modern lathe that lowers the costs would be a rationalization.'
					}
				],
				medium: [
					{
						text: 'What is typical of static methods?',
						correct: [
							'They look at an average year',
							'They ignore when exactly payments happen',
							'They calculate with costs and revenues'
						],
						wrong: ['They discount all payments', 'They need a complete plan of all payments'],
						why: 'That makes them simple, but less exact than dynamic methods, which work with payments and interest.'
					},
					{
						text: 'What is a decision between two exclusive alternatives called?',
						answer: 'Auswahlentscheidung (choice)',
						wrong: [
							'Ja-Nein-Entscheidung (accept or reject)',
							'Programmentscheidung (investment program)',
							'Nutzungsdauerentscheidung (length of use)'
						],
						why: 'With accept or reject, a single project is compared with doing nothing. A program combines several projects.'
					},
					{
						text: 'Why are imputed interest costs part of a cost comparison, even if a company needs no loan?',
						answer: 'The tied up money could earn interest elsewhere',
						wrong: [
							'Tax law demands an interest payment',
							'The machine loses value with interest',
							'The interest pays for the replacement'
						],
						why: 'These are opportunity costs (Opportunitätskosten): what the best alternative would have brought.'
					}
				],
				hard: [
					{
						text: 'An investment has uneven yearly profits. What is a real average (echter Durchschnitt)?',
						answer: 'The mean of the values of all years of use',
						wrong: [
							'The values of the first year for all years',
							'The mean of the best and the worst year',
							'The value of a year with normal weather and prices'
						],
						why: 'Primitive methods use the first or a typical year as an unreal average (unechter Durchschnitt). It is less work, but can be misleading.'
					},
					{
						text: 'The residual value of a machine rises, everything else stays the same. What happens in the static calculation?',
						correct: ['Depreciation falls', 'Imputed interest rises'],
						wrong: ['Average capital falls', 'Imputed interest falls'],
						why: 'More capital stays tied up, so interest rises. As long as the rate is below 2 / n, the total costs still fall.'
					},
					{
						text: 'Project A has the higher profit, project B the higher profitability. Which statement is right?',
						answer: 'It depends on what the money left over with B can earn',
						wrong: [
							'A is always better, as profit is what counts',
							'B is always better, as it uses the money better',
							'This can’t happen with a correct calculation'
						],
						why: 'B ties up less capital. Only if the difference brings enough elsewhere, B wins overall.'
					}
				]
			}
		})
	}
};
