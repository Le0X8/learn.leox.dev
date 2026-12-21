import {
	actualDays,
	actualYears,
	days30,
	formatDay,
	yearLength,
	type CalendarDay
} from '#lib/finance/math.js';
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
import { quizGenerators } from '#lib/trainer/quiz.js';

const compounding = [
	{ m: 2, adverb: 'every six months', unit: 'half-year' },
	{ m: 4, adverb: 'quarterly', unit: 'quarter' },
	{ m: 12, adverb: 'monthly', unit: 'month' }
] as const;

const effective = (rate: number, m: number) => (1 + rate / m) ** m - 1;

function randomDay(rng: Rng, year: number, months: readonly [number, number]): CalendarDay {
	return { day: int(rng, 1, 28), month: int(rng, ...months), year };
}

const usances = ['30/360', 'act/360', 'act/365', 'act/act'] as const;
type Usance = (typeof usances)[number];

export function yearFraction(usance: Usance, from: CalendarDay, to: CalendarDay): number {
	if (usance === '30/360') return days30(from, to) / 360;
	if (usance === 'act/act') return actualYears(from, to);
	return actualDays(from, to) / (usance === 'act/360' ? 360 : 365);
}

/** Simple interest before the first and after the last interest date, compound interest between them. */
export const mixedValue = (
	capital: number,
	rate: number,
	before: number,
	years: number,
	after: number
) => capital * (1 + before * rate) * (1 + rate) ** years * (1 + after * rate);

type Kind =
	| 'simple'
	| 'compound'
	| 'duration'
	| 'effective'
	| 'equivalent'
	| 'day-count'
	| 'mixed'
	| 'basics';

export const interestTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'interest-trainer',
	kinds: {
		simple: 'Simple interest',
		compound: 'Compound interest',
		duration: 'How long does it take?',
		effective: 'Effective rate',
		equivalent: 'Equivalent rates',
		'day-count': 'Counting interest days',
		mixed: 'Mixed interest',
		basics: 'Terms and relations'
	},
	difficulties: {
		easy: 'One formula, straight ahead',
		medium: 'Solve for another variable',
		hard: 'Several steps and comparisons'
	},
	targetSeconds: {
		simple: 60,
		compound: 60,
		duration: 60,
		effective: 60,
		equivalent: 65,
		'day-count': 60,
		mixed: 100,
		basics: 25
	},
	generators: {
		simple(rng, difficulty) {
			const capital = int(rng, 12, 95) * 100;
			const months = pick(rng, [3, 4, 5, 6, 7, 9, 10, 11]);
			const rate = step(rng, 0.0025, 0.0095, 0.0005) + (rng() < 0.5 ? 0 : 0.0002);
			const end = capital * (1 + months * rate);
			const hint = formula('K_{n} = K_{0} · (1 + n · i)', 'Z = K_{0} · n · i');
			if (difficulty === 'easy')
				return {
					question: `${euro(capital)} earn simple interest of ${percent(rate)} per month. How much money is there after ${months} months?`,
					fields: [
						euroField({
							id: 'end',
							label: 'Final value in €',
							german: 'Endwert',
							value: end,
							mistakes: [
								{ value: capital * (1 + rate) ** months, note: 'That is compound interest.' },
								{ value: end - capital, note: 'That is only the interest, without the capital.' },
								{ value: capital * (1 + rate), note: 'That is the value after one month.' }
							]
						})
					],
					hint,
					explanation: [
						`Every month brings the same interest: ${euro(capital)} · ${percent(rate)} = ${euro(capital * rate)}.`,
						`K_{${months}} = ${short(capital)} · (1 + ${months} · ${short(rate, 6)}) = ${euro(end)}.`
					]
				};
			if (difficulty === 'medium') {
				if (rng() < 0.5)
					return {
						question: `Simple interest of ${percent(rate)} per month should turn your deposit into ${euro(capital)} within ${months} months. How much do you have to deposit?`,
						fields: [
							euroField({
								id: 'start',
								label: 'Deposit in €',
								german: 'Barwert',
								value: capital / (1 + months * rate),
								mistakes: [
									{
										value: capital * (1 - months * rate),
										note: 'The interest is earned on the deposit, not on the final value. Divide.'
									},
									{ value: capital / (1 + rate) ** months, note: 'That is compound interest.' },
									{ value: end, note: 'That is the way forward. You need the value before.' }
								]
							})
						],
						hint,
						explanation: [
							'Solve K_{n} = K_{0} · (1 + n · i) for K_{0}.',
							`K_{0} = ${short(capital)} / (1 + ${months} · ${short(rate, 6)}) = ${euro(capital / (1 + months * rate))}.`
						]
					};
				const interest = Math.round(capital * rate * months * 100) / 100;
				const monthly = interest / capital / months;
				return {
					question: `A deposit of ${euro(capital)} brought ${euro(interest)} of simple interest in ${months} months. What is the interest rate per month?`,
					fields: [
						rateField({
							id: 'rate',
							label: 'Rate per month in %, four decimals',
							german: 'Monatszinssatz',
							value: monthly,
							decimals: 4,
							mistakes: [
								{ value: interest / capital, note: 'That is the rate for the whole time.' },
								{ value: monthly * 12, note: 'That is the rate per year.' },
								{
									value: interest / (capital + interest) / months,
									note: 'The interest refers to the deposit, not to the final value.'
								}
							]
						})
					],
					hint,
					explanation: [
						'From Z = K_{0} · n · i follows i = Z / (K_{0} · n).',
						`i = ${short(interest)} / (${short(capital)} · ${months}) = ${percent(monthly)} per month.`
					]
				};
			}
			// Neat numbers, so that the time is a whole number of months.
			const high = pick(rng, [0.02, 0.025, 0.03, 0.04]);
			const interest = capital * high * months;
			const compound = (1 + high * months) ** (1 / months) - 1;
			return {
				question: `You get back ${euro(capital + interest)}, of which ${euro(interest)} are interest. The money earned simple interest of ${percent(high)} per month. How long was it invested, and which monthly rate gives the same result with compound interest?`,
				fields: [
					numberField({
						id: 'months',
						label: 'Time in months',
						german: 'Laufzeit',
						value: months,
						exact: true,
						mistakes: []
					}),
					rateField({
						id: 'rate',
						label: 'Compound rate per month in %',
						german: 'Monatszins bei geometrischer Verzinsung',
						value: compound,
						mistakes: [
							{ value: high, note: 'With compound interest, a lower rate is enough.' },
							{ value: high * months, note: 'That is the rate for the whole time.' }
						]
					})
				],
				hint: formula('K_{n} = K_{0} · (1 + n · i)', 'K_{n} = K_{0} · (1 + i)^{n}'),
				explanation: [
					`The deposit was ${euro(capital + interest)} − ${euro(interest)} = ${euro(capital)}. It earns ${euro(capital * high)} per month, so it took ${short(interest)} / ${short(capital * high)} = ${months} months.`,
					`With compound interest: (1 + i)^{${months}} = ${short(capital + interest)} / ${short(capital)} = ${short(1 + high * months)}.`,
					`i = ${short(1 + high * months)}^{1/${months}} − 1 = ${percent(compound)}. It is lower, as the interest earns interest, too.`
				]
			};
		},

		compound(rng, difficulty) {
			const capital = int(rng, 11, 98) * 100;
			const rate = step(rng, 0.012, 0.068, 0.004);
			const years = int(rng, 3, 14);
			const end = capital * (1 + rate) ** years;
			const hint = formula('K_{n} = K_{0} · (1 + i)^{n}', 'Z_{t} = K_{t−1} · i');
			if (difficulty === 'easy')
				return {
					question: `${euro(capital)} are invested for ${years} years at ${percent(rate)} per year with compound interest. What is the final value?`,
					fields: [
						euroField({
							id: 'end',
							label: 'Final value in €',
							german: 'Endwert',
							value: end,
							mistakes: [
								{ value: capital * (1 + rate * years), note: 'That is simple interest.' },
								{ value: capital / (1 + rate) ** years, note: 'You discounted instead.' },
								{ value: end - capital, note: 'That is only the interest.' },
								{ value: end / (1 + rate), note: 'One year is missing.' }
							]
						})
					],
					hint,
					explanation: [
						`K_{${years}} = ${short(capital)} · ${short(1 + rate)}^{${years}} = ${euro(end)}.`
					]
				};
			if (difficulty === 'medium') {
				const other = rate + pick(rng, [0.008, 0.012, 0.018]);
				const needed = end / (1 + other) ** years;
				return {
					question: `Your bank pays ${percent(rate)} per year on ${euro(capital)}, a friend’s bank pays ${percent(other)}. Both add the interest once a year. How much does your friend have to deposit to own the same amount as you after ${years} years?`,
					fields: [
						euroField({
							id: 'start',
							label: 'Deposit in €',
							german: 'Barwert',
							value: needed,
							mistakes: [
								{ value: end, note: 'That is what both own at the end. Discount it.' },
								{
									value: (capital * (1 + other) ** years) / (1 + rate) ** years,
									note: 'You swapped the two rates.'
								},
								{ value: (capital * rate) / other, note: 'Compound interest isn’t proportional.' }
							]
						})
					],
					hint,
					explanation: [
						`You own ${short(capital)} · ${short(1 + rate)}^{${years}} = ${euro(end)} at the end.`,
						`Discounted with the other rate: ${short(end, 2)} / ${short(1 + other)}^{${years}} = ${euro(needed)}.`,
						'Don’t round the quotient of the two factors too early, as the power makes the error larger.'
					]
				};
			}
			const quarters = int(rng, 5, 11);
			const quarterly = pick(rng, [0.008, 0.012, 0.015, 0.0125]);
			const last = Math.round(capital * (1 + quarterly) ** (quarters - 1) * quarterly * 100) / 100;
			const before = last / quarterly;
			return {
				question: `A deposit earns compound interest of ${percent(quarterly)} per quarter. For quarter ${quarters}, ${euro(last)} of interest were added. How much was deposited in the beginning?`,
				fields: [
					euroField({
						id: 'start',
						label: 'Deposit in €',
						german: 'Anfangskapital',
						value: before / (1 + quarterly) ** (quarters - 1),
						mistakes: [
							{
								value: before,
								note: `That is the capital at the start of quarter ${quarters}. Discount it.`
							},
							{
								value: before / (1 + quarterly) ** quarters,
								note: 'One quarter too many: the interest is calculated from the capital before it.'
							}
						]
					})
				],
				hint,
				explanation: [
					`The interest belongs to the capital at the start of the quarter: K_{${quarters - 1}} = ${short(last)} / ${short(quarterly)} = ${euro(before)}.`,
					`Discount it over ${quarters - 1} quarters: ${short(before, 2)} / ${short(1 + quarterly)}^{${quarters - 1}} = ${euro(before / (1 + quarterly) ** (quarters - 1))}.`
				]
			};
		},

		duration(rng, difficulty) {
			const rate = step(rng, 0.014, 0.062, 0.002);
			const start = int(rng, 15, 80) * 100;
			const hint = formula(
				'Compound: n = ln(K_{n} / K_{0}) / ln(1 + i)',
				'Simple: n = (K_{n} − K_{0}) / (K_{0} · i)'
			);
			if (difficulty === 'hard') {
				const factor = pick(rng, [1.5, 2.5, 4, 5]);
				const exact = Math.log(factor) / Math.log(1 + rate);
				const simple = (factor - 1) / rate;
				return {
					question: `Money earns ${percent(rate)} per year, added at the end of each year. After how many full years is it worth at least ${factor} times as much, with compound and with simple interest?`,
					fields: [
						numberField({
							id: 'compound',
							label: 'Years with compound interest',
							german: 'Geometrische Verzinsung',
							value: Math.ceil(exact),
							exact: true,
							mistakes: [
								{
									value: Math.floor(exact),
									note: 'It isn’t enough by then. Round up, as interest is only added once a year.'
								}
							]
						}),
						numberField({
							id: 'simple',
							label: 'Years with simple interest',
							german: 'Lineare Verzinsung',
							value: Math.ceil(simple - 1e-9),
							exact: true,
							mistakes: [
								{ value: Math.floor(simple), note: 'It isn’t enough by then. Round up.' },
								{ value: Math.ceil(factor / rate), note: 'Only the increase has to be earned.' }
							]
						})
					],
					hint,
					explanation: [
						'The deposit cancels out: only the factor matters.',
						`Compound: ln(${factor}) / ln(${short(1 + rate)}) = ${show(exact)}, so ${Math.ceil(exact)} years.`,
						`Simple: (${factor} − 1) / ${short(rate)} = ${show(simple)}, so ${Math.ceil(simple - 1e-9)} years.`
					]
				};
			}
			const end = Math.round((start * (1 + int(rng, 12, 60) / 100)) / 50) * 50 + 25;
			const exact = Math.log(end / start) / Math.log(1 + rate);
			const simple = (end - start) / (start * rate);
			if (difficulty === 'easy')
				return {
					question: `How many years does it take until ${euro(start)} grow to ${euro(end)} at ${percent(rate)} per year with compound interest? Give the exact result of the formula.`,
					fields: [
						numberField({
							id: 'years',
							label: 'Years, two decimals',
							german: 'Laufzeit',
							value: exact,
							mistakes: [
								{ value: simple, note: 'That is simple interest.' },
								{
									value: Math.log(end - start) / Math.log(1 + rate),
									note: 'Subtract the logarithms, not the amounts.'
								},
								{ value: Math.log(end / start) / rate, note: 'Divide by ln(1 + i), not by i.' }
							]
						})
					],
					hint,
					explanation: [
						`(1 + i)^{n} = K_{n} / K_{0} = ${short(end)} / ${short(start)} = ${short(end / start, 6)}.`,
						`n = ln(${short(end / start, 6)}) / ln(${short(1 + rate)}) = ${show(exact)} years.`
					]
				};
			const isCompound = rng() < 0.5;
			const chosen = isCompound ? exact : simple;
			return {
				question: `An account has ${euro(start)}. It earns ${isCompound ? 'compound' : 'simple'} interest of ${percent(rate)} per year, which is added at the end of each year. After how many years are there at least ${euro(end)}?`,
				fields: [
					numberField({
						id: 'years',
						label: 'Full years',
						german: 'Volle Jahre',
						value: Math.ceil(chosen),
						exact: true,
						mistakes: [
							{
								value: Math.floor(chosen),
								note: 'It isn’t enough by then. Round up, as interest is only added once a year.'
							},
							{
								value: Math.ceil(isCompound ? simple : exact),
								note: `That is ${isCompound ? 'simple' : 'compound'} interest.`
							}
						]
					})
				],
				hint,
				explanation: [
					isCompound
						? `n = ln(${short(end)} / ${short(start)}) / ln(${short(1 + rate)}) = ${show(exact)}.`
						: `n = (${short(end)} − ${short(start)}) / (${short(start)} · ${short(rate)}) = ${show(simple)}.`,
					`Interest is only added at the end of a year, so round up: ${Math.ceil(chosen)} years.`
				]
			};
		},

		effective(rng, difficulty) {
			const rate = step(rng, 0.021, 0.117, 0.004);
			const { m, adverb } = pick(rng, compounding);
			const hint = formula(
				'i* = (1 + i / m)^{m} − 1',
				'Continuous: K_{n} = K_{0} · e^{i · n}, i* = e^{i} − 1'
			);
			if (difficulty === 'easy')
				return {
					question: `A loan has a nominal rate of ${percent(rate)} per year, and interest is added ${adverb}. What is the effective rate per year?`,
					fields: [
						rateField({
							id: 'rate',
							label: 'Effective rate in %, three decimals',
							german: 'Effektivzinssatz',
							value: effective(rate, m),
							decimals: 3,
							mistakes: [
								{ value: rate, note: 'That is the nominal rate. It ignores compound interest.' },
								{ value: rate / m, note: 'That is the rate per period.' },
								{ value: Math.exp(rate) - 1, note: 'That is continuous interest.' },
								{
									value: (1 + rate) ** (1 / m) - 1,
									note: 'The rate per period is the nominal rate divided by m.'
								}
							]
						})
					],
					hint,
					explanation: [
						`Every period has the rate ${percent(rate)} / ${m} = ${percent(rate / m, 5)}.`,
						`i* = (1 + ${short(rate / m, 7)})^{${m}} − 1 = ${percent(effective(rate, m))}.`
					]
				};
			if (difficulty === 'medium') {
				const capital = int(rng, 13, 87) * 200;
				const years = pick(rng, [2, 4, 5, 6, 7, 8]);
				const end = capital * Math.exp(rate * years);
				return {
					question: `${euro(capital)} earn continuous interest of ${percent(rate)} per year for ${years} years. What are the final value and the effective rate per year?`,
					fields: [
						euroField({
							id: 'end',
							label: 'Final value in €',
							german: 'Endwert bei stetiger Verzinsung',
							value: end,
							mistakes: [
								{ value: capital * (1 + rate) ** years, note: 'That is yearly interest.' },
								{ value: capital * Math.exp(rate), note: 'The time is missing in the exponent.' }
							]
						}),
						rateField({
							id: 'rate',
							label: 'Effective rate in %, three decimals',
							german: 'Effektivzinssatz',
							value: Math.exp(rate) - 1,
							decimals: 3,
							mistakes: [
								{ value: rate, note: 'That is the nominal rate.' },
								{ value: Math.exp(rate * years) - 1, note: 'That is the rate for the whole time.' }
							]
						})
					],
					hint,
					explanation: [
						`K_{${years}} = ${short(capital)} · e^{${short(rate)} · ${years}} = ${euro(end)}.`,
						`One year with the effective rate has to give the same: i* = e^{${short(rate)}} − 1 = ${percent(Math.exp(rate) - 1)}.`,
						'No other way of adding interest reaches a higher final value at the same nominal rate.'
					]
				};
			}
			// The more frequent one has the lower nominal rate, so it takes a calculation.
			const [often, rarely] = pick(rng, [
				[12, 2],
				[12, 4],
				[4, 1],
				[12, 1]
			]);
			const same = often * ((1 + effective(rate, rarely)) ** (1 / often) - 1);
			const gap = pick(rng, [-0.0009, -0.0006, 0.0006, 0.0009]);
			const lower = Number((same + gap).toFixed(4));
			const [a, b] = [effective(lower, often), effective(rate, rarely)];
			const times = { 1: 'once', 2: 'twice', 4: 'four times', 12: 'twelve times' } as const;
			return {
				question: `Lender A charges a nominal ${percent(lower)} per year and adds the interest ${times[often as 12]} a year. Lender B charges ${percent(rate)} and adds it ${times[rarely as 2]} a year. What are the effective rates, and which lender costs you more?`,
				fields: [
					rateField({
						id: 'a',
						label: 'Effective rate of A in %',
						german: 'Effektivzins von A',
						value: a,
						mistakes: [{ value: lower, note: 'That is the nominal rate.' }]
					}),
					rateField({
						id: 'b',
						label: 'Effective rate of B in %',
						german: 'Effektivzins von B',
						value: b,
						mistakes: [{ value: rate / rarely, note: 'That is the rate per period.' }]
					}),
					{
						id: 'more',
						label: 'More expensive',
						german: 'Teurer',
						format: choice(['Lender A', 'Lender B']),
						answer: a > b ? 'Lender A' : 'Lender B'
					}
				],
				hint,
				explanation: [
					`A: (1 + ${short(lower, 5)} / ${often})^{${often}} − 1 = ${percent(a)}.`,
					rarely === 1
						? `B: with interest once a year, the effective rate is the nominal one, ${percent(b)}.`
						: `B: (1 + ${short(rate)} / ${rarely})^{${rarely}} − 1 = ${percent(b)}.`,
					'Nominal rates can’t be compared if interest is added at different intervals, effective ones can.'
				]
			};
		},

		equivalent(rng, difficulty) {
			const rate = step(rng, 0.023, 0.113, 0.005);
			const { m, unit } = pick(rng, compounding);
			const hint = formula(
				'Compound: i_{m} = (1 + i)^{1/m} − 1',
				'Simple: i_{m} = i / m',
				'K_{0} = K / (1 + i)^{months / 12}'
			);
			if (difficulty === 'easy') {
				const period = (1 + rate) ** (1 / m) - 1;
				return {
					question: `Which rate per ${unit} is equivalent to ${percent(rate)} per year with compound interest?`,
					fields: [
						rateField({
							id: 'rate',
							label: `Rate per ${unit} in %, four decimals`,
							german: 'Konformer Zinssatz',
							value: period,
							decimals: 4,
							mistakes: [
								{
									value: rate / m,
									note: 'That is the proportional rate. It is only equivalent with simple interest.'
								},
								{ value: (1 + rate / m) ** m - 1, note: 'That is the effective rate per year.' }
							]
						})
					],
					hint,
					explanation: [
						`After ${m} periods, the value has to be the same as after a year: (1 + i_{${m}})^{${m}} = ${short(1 + rate)}.`,
						`i_{${m}} = ${short(1 + rate)}^{1/${m}} − 1 = ${percent(period)}.`,
						`It is lower than the proportional rate ${percent(rate / m)} (relativer Zinssatz).`
					]
				};
			}
			if (difficulty === 'medium') {
				const period = Number((rate / m).toFixed(4));
				const yearly = (1 + period) ** m - 1;
				return {
					question: `An account pays ${percent(period)} per ${unit} with compound interest. What is the equivalent rate per year, and of which nominal rate is it the effective one?`,
					fields: [
						rateField({
							id: 'yearly',
							label: 'Equivalent yearly rate in %, three decimals',
							german: 'Konformer Jahreszinssatz',
							value: yearly,
							decimals: 3,
							mistakes: [
								{ value: period * m, note: 'That is the nominal rate, without compound interest.' }
							]
						}),
						rateField({
							id: 'nominal',
							label: 'Nominal rate per year in %',
							german: 'Nominalzinssatz',
							value: period * m,
							mistakes: [{ value: yearly, note: 'That is the effective rate.' }]
						})
					],
					hint,
					explanation: [
						`Equivalent: (1 + ${short(period, 6)})^{${m}} − 1 = ${percent(yearly)}.`,
						`Nominal rates are simply multiplied: ${m} · ${percent(period)} = ${percent(period * m)}.`
					]
				};
			}
			const amount = int(rng, 11, 79) * 100;
			const months = pick(rng, [7, 9, 13, 15, 17, 19, 21, 26, 28, 31]);
			const value = amount / (1 + rate) ** (months / 12);
			return {
				question: `You will receive ${euro(amount)} in ${months} months. Interest is ${percent(rate)} per year, and within a year, the equivalent monthly rate applies. What is the payment worth today?`,
				fields: [
					euroField({
						id: 'value',
						label: 'Present value in €',
						german: 'Barwert bei konformer Verzinsung',
						value,
						mistakes: [
							{
								value: amount / (1 + rate / 12) ** months,
								note: 'You used the proportional monthly rate i / 12.'
							},
							{ value: amount * (1 + rate) ** (months / 12), note: 'Discount instead.' },
							{ value: amount / (1 + rate) ** months, note: 'The rate is per year, not per month.' }
						]
					})
				],
				hint,
				explanation: [
					`With the equivalent monthly rate ${short(1 + rate)}^{1/12} − 1 = ${percent((1 + rate) ** (1 / 12) - 1)}, discount over ${months} months.`,
					`It is the same as a fraction in the exponent: ${short(amount)} / ${short(1 + rate)}^{${months}/12} = ${euro(value)}.`
				]
			};
		},

		'day-count'(rng, difficulty) {
			const year = pick(rng, [2020, 2024, 2025, 2027, 2028]);
			const from = randomDay(rng, year, [1, 5]);
			const to = { ...randomDay(rng, year, [7, 11]), day: pick(rng, [9, 18, 24, 30]) };
			const hint = formula(
				'`30/360`: every month has 30 days, the 31st counts as the 30th',
				'`act`: real days, without the first one, with the last one',
				'`act/act`: the days of each year over 365 or 366'
			);
			if (difficulty === 'easy')
				return {
					question: `How many interest days are there from ${formatDay(from)} to ${formatDay(to)} with \`30/360\`, and how many with \`act/360\`?`,
					fields: [
						numberField({
							id: 'thirty',
							label: 'Days with 30/360',
							german: 'Deutsche Methode',
							value: days30(from, to),
							exact: true,
							mistakes: [
								{ value: actualDays(from, to), note: 'Those are the real days.' },
								{ value: days30(from, to) + 1, note: 'The first day doesn’t count.' }
							]
						}),
						numberField({
							id: 'actual',
							label: 'Days with act/360',
							german: 'Eurozinsmethode',
							value: actualDays(from, to),
							exact: true,
							mistakes: [
								{ value: days30(from, to), note: 'act counts the real days.' },
								{ value: actualDays(from, to) + 1, note: 'The first day doesn’t count.' }
							]
						})
					],
					hint,
					explanation: [
						`\`30/360\`: ${to.month - from.month} months · 30 + (${to.day} − ${from.day}) = ${days30(from, to)} days.`,
						`act: the real days, without the first one: ${actualDays(from, to)}. ${yearLength(year) === 366 ? `February ${year} has 29 days.` : ''}`.trim()
					]
				};
			if (difficulty === 'medium') {
				const capital = int(rng, 21, 93) * 1000;
				const rate = step(rng, 0.013, 0.049, 0.004);
				const usance = pick(rng, ['act/360', 'act/365', '30/360'] as const);
				const part = yearFraction(usance, from, to);
				const interest = capital * rate * part;
				const others = usances.filter((other) => other !== usance);
				return {
					question: `${euro(capital)} earn simple interest of ${percent(rate)} per year from ${formatDay(from)} to ${formatDay(to)}. How much interest is that with \`${usance}\`?`,
					fields: [
						euroField({
							id: 'interest',
							label: 'Interest in €',
							german: 'Zinsen',
							value: interest,
							mistakes: [
								{ value: capital + interest, note: 'Only the interest is asked for.' },
								...others.map((other) => ({
									value: capital * rate * yearFraction(other, from, to),
									note: `That is ${other}.`
								}))
							]
						})
					],
					hint,
					explanation: [
						`There are ${usance === '30/360' ? days30(from, to) : actualDays(from, to)} interest days, so the fraction is ${short(part, 6)}.`,
						`${short(capital)} · ${short(rate)} · ${short(part, 6)} = ${euro(interest)}.`
					]
				};
			}
			const start = randomDay(rng, pick(rng, [2019, 2020, 2023, 2024, 2027]), [9, 12]);
			const end = randomDay(rng, start.year + 1, [2, 4]);
			const newYear = { day: 31, month: 12, year: start.year };
			const [before, after] = [actualDays(start, newYear), actualDays(newYear, end)];
			return {
				question: `Interest is calculated from ${formatDay(start)} to ${formatDay(end)} with \`act/act\`. How many days belong to each year, and which fraction of a year is it?`,
				fields: [
					numberField({
						id: 'before',
						label: `Days in ${start.year}`,
						value: before,
						exact: true,
						mistakes: [{ value: before + 1, note: 'The first day doesn’t count.' }]
					}),
					numberField({
						id: 'after',
						label: `Days in ${end.year}`,
						value: after,
						exact: true,
						mistakes: [{ value: after - 1, note: 'The last day counts.' }]
					}),
					numberField({
						id: 'fraction',
						label: 'Fraction of a year, five decimals',
						german: 'Zinsfaktor',
						value: actualYears(start, end),
						decimals: 5,
						mistakes: [
							...(yearLength(start.year) === yearLength(end.year)
								? []
								: [
										{ value: (before + after) / 365, note: 'One of the years has 366 days.' },
										{ value: (before + after) / 366, note: 'Only one of the years has 366 days.' }
									])
						]
					})
				],
				hint,
				explanation: [
					`${before} days up to 31.12.${start.year}, then ${after} days in ${end.year}.`,
					`${before} / ${yearLength(start.year)} + ${after} / ${yearLength(end.year)} = ${short(actualYears(start, end), 5)}.`
				]
			};
		},

		mixed(rng, difficulty) {
			const capital = int(rng, 23, 88) * 100;
			const rate = step(rng, 0.018, 0.062, 0.004);
			const hint = formula(
				'Mixed: K = K_{0} · (1 + α · i) · (1 + i)^{n} · (1 + β · i)',
				'Equivalent (ISMA): K = K_{0} · (1 + i)^{α + n + β}'
			);
			const result = (a: number, years: number, b: number, whole: string) => {
				const value = mixedValue(capital, rate, a, years, b);
				const compound = capital * (1 + rate) ** (a + years + b);
				return {
					value,
					compound,
					field: euroField({
						id: 'end',
						label: 'Final value in €',
						german: 'Endwert bei gemischter Verzinsung',
						value,
						mistakes: [
							{
								value: compound,
								note: 'That is equivalent interest, with a fraction as exponent.'
							},
							{
								value: capital * (1 + rate) ** years,
								note: 'The time before the first and after the last interest date is missing.'
							},
							{
								value: capital * (1 + (a + years + b) * rate),
								note: 'That is simple interest for the whole time.'
							},
							{
								value: mixedValue(capital, rate, a, years + 1, b),
								note: `There are only ${years} full years.`
							}
						]
					}),
					steps: `${short(capital)} · (1 + ${whole} · ${short(rate)}) · ${short(1 + rate)}^{${years}}`
				};
			};
			if (difficulty === 'easy') {
				const [before, after] = [int(rng, 2, 17) * 10, int(rng, 2, 17) * 10];
				const years = int(rng, 2, 6);
				const { value, field, steps } = result(before / 360, years, after / 360, `${before}/360`);
				return {
					question: `${euro(capital)} are paid in ${before} interest days before the first interest date. ${years} full years follow, and ${after} more days until the money is withdrawn. The rate is ${percent(rate)} per year, with \`30/360\` and mixed interest.`,
					fields: [field],
					hint,
					explanation: [
						'The parts of a year at both ends earn simple interest, the full years compound interest.',
						`${steps} · (1 + ${after}/360 · ${short(rate)}) = ${euro(value)}.`
					]
				};
			}
			const isActual = difficulty === 'hard';
			const start = randomDay(rng, pick(rng, [2019, 2020, 2021, 2022, 2023]), [8, 11]);
			const years = int(rng, 2, 4);
			const end = randomDay(rng, start.year + years + 1, [1, 5]);
			const first = { day: 31, month: 12, year: start.year };
			const last = { day: 31, month: 12, year: end.year - 1 };
			const [before, after] = isActual
				? [actualDays(start, first), actualDays(last, end)]
				: [days30(start, first), days30(last, end)];
			const [lengthA, lengthB] = isActual
				? [yearLength(start.year), yearLength(end.year)]
				: [360, 360];
			const { value, compound, field, steps } = result(
				before / lengthA,
				years,
				after / lengthB,
				`${before}/${lengthA}`
			);
			const explanation = [
				`Until the first interest date: ${before} days, α = ${before} / ${lengthA}. Then ${years} full years. After the last one: ${after} days, β = ${after} / ${lengthB}.`,
				`${steps} · (1 + ${after}/${lengthB} · ${short(rate)}) = ${euro(value)}.`
			];
			const question = `${euro(capital)} are deposited on ${formatDay(start)} and withdrawn with all interest on ${formatDay(end)}. Interest of ${percent(rate)} per year is added every 31.12.`;
			if (!isActual)
				return {
					question: `${question} Use mixed interest with \`30/360\`.`,
					fields: [field],
					hint,
					explanation
				};
			return {
				question: `${question} Calculate with \`act/act\`: how much interest is it with mixed interest, and how much with equivalent interest?`,
				fields: [
					euroField({
						id: 'mixed',
						label: 'Mixed interest in €',
						german: 'Zinsen bei gemischter Verzinsung',
						value: value - capital,
						scale: capital / 10,
						mistakes: [{ value, note: 'Only the interest is asked for.' }]
					}),
					euroField({
						id: 'compound',
						label: 'Equivalent interest in €',
						german: 'Zinsen bei konformer Verzinsung',
						value: compound - capital,
						scale: capital / 10,
						mistakes: [{ value: compound, note: 'Only the interest is asked for.' }]
					})
				],
				hint,
				explanation: [
					...explanation,
					`Equivalent: ${short(capital)} · ${short(1 + rate)}^{${short(before / lengthA + years + after / lengthB, 5)}} = ${euro(compound)}. Mixed interest is always at least as good for savers.`
				]
			};
		},

		...quizGenerators<'basics'>({
			basics: {
				easy: [
					{
						text: 'What does the discount factor (Abzinsungsfaktor) do?',
						answer: 'It turns a final value into a present value',
						wrong: [
							'It turns a present value into a final value',
							'It turns a nominal rate into an effective one',
							'It turns a yearly rate into a monthly one'
						],
						why: 'It is 1 / (1 + i), the reciprocal of the compounding factor (Aufzinsungsfaktor) q = 1 + i.'
					},
					{
						text: 'Which names mean interest that earns interest itself?',
						correct: ['Compound interest', 'Geometric interest', 'Exponential interest'],
						wrong: ['Linear interest', 'Proportional interest'],
						why: 'Geometrische and exponentielle Verzinsung are the same as interest with Zinseszinsen. Linear (einfache) interest is always calculated from the original capital.'
					},
					{
						text: 'A rate is written as “p. Q.”. What does it refer to?',
						answer: 'A quarter of a year',
						wrong: ['A whole year', 'A single day', 'A quarter of the capital'],
						why: 'p. a. is per year, p. H. per half-year, p. Q. per quarter and p. M. per month.'
					},
					{
						text: 'The rate is 3%. How large are Zinssatz and Zinsfuß?',
						answer: 'Zinssatz 0.03, Zinsfuß 3',
						wrong: ['Zinssatz 3, Zinsfuß 0.03', 'Both are 0.03', 'Zinssatz 1.03, Zinsfuß 0.03'],
						why: 'The Zinsfuß is only the number in front of the percent sign. 3% and 0.03 are the same Zinssatz.'
					}
				],
				medium: [
					{
						text: 'Interest is added more often, at the same nominal rate. What happens?',
						correct: ['The effective rate rises', 'The final value rises up to a limit'],
						wrong: [
							'The final value rises without a limit',
							'The nominal rate rises',
							'The rate per period rises'
						],
						why: 'The limit is continuous interest (stetige Verzinsung) with the factor e^{i}. The rate per period i / m gets smaller.'
					},
					{
						text: 'A loan is paid out with a Disagio. Which amount is the interest calculated from?',
						answer: 'The full nominal amount',
						wrong: [
							'The amount that was paid out',
							'The Disagio only',
							'The average of both amounts'
						],
						why: 'A Disagio is a deduction from the nominal amount, an Agio a surcharge. Interest and repayment still refer to the nominal amount, so the effective rate is higher.'
					},
					{
						text: 'With which kind of interest is the proportional rate i / m equivalent (konform) to i?',
						answer: 'Only with simple interest',
						wrong: ['Only with compound interest', 'With any kind of interest', 'With none at all'],
						why: 'Equivalent means that both give the same final value. With compound interest, that takes (1 + i)^{1/m} − 1.'
					},
					{
						text: 'When may two payments be added up directly?',
						answer: 'If they refer to the same point in time',
						wrong: [
							'If they have the same size',
							'If both are received and none is paid',
							'If the interest rate stays the same'
						],
						why: 'Payments at different times have to be compounded or discounted to the same point in time first.'
					}
				],
				hard: [
					{
						text: 'The rate, the start and a term of several years are the same. Which statements about the final values are true?',
						correct: [
							'Continuous interest is above yearly compound interest',
							'Compound interest is above simple interest',
							'After exactly one year, simple and yearly compound interest are equal'
						],
						wrong: [
							'Simple interest catches up after enough years',
							'Monthly interest is above continuous interest'
						],
						why: 'With one period, there is no interest on interest yet. After that, the gap keeps growing. Continuous interest is the upper limit.'
					},
					{
						text: 'Why is mixed interest never worse for savers than equivalent interest?',
						answer: 'Within a year, the simple interest is above the compound one',
						wrong: [
							'It counts more interest days in the same time',
							'It adds the interest once more in the first year',
							'It uses the higher effective rate for the full years'
						],
						why: '1 + α · i ≥ (1 + i)^{α} for α between 0 and 1. The full years are the same with both methods.'
					},
					{
						text: 'Which assumptions belong to a perfect capital market (vollkommener Kapitalmarkt)?',
						correct: [
							'Borrowing and lending cost the same rate',
							'There are no fees and taxes',
							'Everybody has the same expectations'
						],
						wrong: [
							'Every participant can only borrow a limited amount',
							'Banks know more than their customers'
						],
						why: 'Any amount can be borrowed or lent at the only interest rate, and everybody acts rationally.'
					},
					{
						text: 'The interest rate is negative and a year has several interest dates. What about the proportional and the equivalent rate?',
						answer: 'The proportional rate is still at least as high',
						wrong: [
							'The equivalent rate is now higher',
							'Both are exactly the same',
							'Neither of them is defined'
						],
						why: '(1 + i / m)^{m} ≥ 1 + i also holds for negative rates above −100%. So i / m ≥ (1 + i)^{1/m} − 1.'
					}
				]
			}
		})
	}
};
