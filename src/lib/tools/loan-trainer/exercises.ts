import { annuityFactor, internalRate } from '#lib/finance/math.js';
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
import { int, pick, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { germanTypes, loanTypes, repaymentPlan, residualDebt, type LoanYear } from './plans';

const planHint = formula(
	'Interest: Z_{t} = K_{t−1} · i',
	'Annuity: A_{t} = Z_{t} + T_{t}',
	'Debt: K_{t} = K_{t−1} − T_{t}'
);
const annuityHint = formula(
	'A = K_{0} / RBF(i, n)',
	'T_{t} = T_{1} · (1 + i)^{t−1}',
	'K_{t} = K_{0} · (1 + i)^{t} − A · ((1 + i)^{t} − 1) / i'
);

const columns = [
	['start', 'Debt before'],
	['interest', 'Interest'],
	['principal', 'Principal'],
	['payment', 'Payment'],
	['end', 'Debt after']
] as const satisfies readonly (readonly [keyof LoanYear, string])[];

type Kind =
	'plan' | 'gaps' | 'types' | 'annuity' | 'residual' | 'equal-principal' | 'disagio' | 'basics';

export const loanTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'loan-trainer',
	kinds: {
		plan: 'Repayment plans',
		gaps: 'Plans with gaps',
		types: 'Recognize the type',
		annuity: 'Annuity loans',
		residual: 'Remaining debt and term',
		'equal-principal': 'Equal principal payments',
		disagio: 'Loans with a discount',
		basics: 'Terms and relations'
	},
	difficulties: {
		easy: 'One formula or a short plan',
		medium: 'Any year, and longer plans',
		hard: 'Unknown rates, terms and full plans'
	},
	targetSeconds: {
		plan: 120,
		gaps: 120,
		types: 35,
		annuity: 75,
		residual: 80,
		'equal-principal': 60,
		disagio: 75,
		basics: 25
	},
	generators: {
		plan(rng, difficulty) {
			const years = { easy: 2, medium: 3, hard: 4 }[difficulty];
			const type = pick(
				rng,
				difficulty === 'easy'
					? loanTypes.slice(0, 3)
					: loanTypes.slice(difficulty === 'hard' ? 2 : 1)
			);
			const loan = int(rng, 11, 58) * 600;
			const rate = step(rng, 0.025, 0.095, 0.005);
			const plan = repaymentPlan(type, loan, rate, years);
			const sum = plan.reduce((total, { interest }) => total + interest, 0);
			return {
				question: `Fill in the repayment plan of a loan of ${euro(loan)} over ${years} years at ${percent(rate)}. Type: ${type.toLowerCase()} (${germanTypes[type]}). If interest isn’t paid, the principal is negative.`,
				tables: [
					{
						head: ['Year', ...columns.map(([, label]) => label)],
						rows: plan.map((row) => [
							String(row.year),
							...columns.map(([key, label]) =>
								// The rest of the first column repeats the last one.
								key === 'start'
									? row.year === 1
										? show(loan)
										: '↵'
									: euroField({
											id: `${key}-${row.year}`,
											label: `${label}, year ${row.year}`,
											value: Math.abs(row[key]) < 1e-6 ? 0 : row[key],
											scale: loan / 4
										})
							)
						])
					}
				],
				hint: planHint,
				explanation: [
					{
						'Bullet loan, interest every year':
							'Only the interest is paid each year. The whole loan is paid back in the last one.',
						'Bullet loan, interest at the end': `Nothing is paid before the end, so the debt grows to ${short(loan)} · ${short(1 + rate)}^{${years - 1}} and is paid back with the interest of the last year.`,
						'Equal principal payments': `Every year pays back ${short(loan)} / ${years} = ${euro(loan / years)}. The interest falls with the debt, and so does the payment.`,
						'Annuity loan': `The payment is always ${short(loan)} / RBF(${percent(rate)}, ${years}) = ${euro(plan[0].payment)}. What the interest leaves is principal.`
					}[type],
					'Each year starts with the debt that was left after the year before (↵).',
					`Interest in total: ${euro(sum)}.`
				]
			};
		},

		types(rng, difficulty) {
			const type = pick(rng, loanTypes);
			const years = difficulty === 'easy' ? 3 : int(rng, 3, 5);
			const loan = int(rng, 4, 32) * 600;
			const rate = step(rng, 0.03, 0.09, 0.005);
			const plan = repaymentPlan(type, loan, rate, years);
			// On easy the debt is visible, on medium the payments, on hard only interest payments.
			const [key, name] = (
				{
					easy: ['end', 'Debt at the end'],
					medium: ['payment', 'Payment'],
					hard: ['payment', 'Payment']
				} as const
			)[difficulty];
			const rateKnown = difficulty !== 'hard';
			const firstInterest = loan * rate;
			return {
				question: rateKnown
					? `A loan of ${euro(loan)} at ${percent(rate)} develops like this. Which type of repayment is it?`
					: `These are the payments of a loan of ${euro(loan)}. Which type of repayment is it, and what is the interest rate?`,
				givenTables: [
					{
						head: ['Year', ...plan.map(({ year }) => String(year))],
						rows: [[name, ...plan.map((row) => show(Math.abs(row[key]) < 1e-6 ? 0 : row[key]))]]
					}
				],
				fields: [
					{
						id: 'type',
						label: 'Type',
						german: 'Tilgungsart',
						format: choice(loanTypes),
						answer: type
					},
					...(rateKnown
						? []
						: [
								rateField({
									id: 'rate',
									label: 'Interest rate in %',
									german: 'Zinssatz',
									value: rate,
									mistakes: [
										{
											value: plan[0].payment / loan,
											note: 'The first payment may contain principal.'
										},
										{
											value:
												(plan.reduce((sum, { payment }) => sum + payment, 0) / loan - 1) / years,
											note: 'That is simple interest on the original debt.'
										}
									]
								})
							])
				],
				hint: planHint,
				explanation: [
					{
						'Bullet loan, interest every year':
							'Only interest is paid, always the same amount, as the debt doesn’t change until the end.',
						'Bullet loan, interest at the end':
							'Nothing is paid before the end, and the debt grows with compound interest.',
						'Equal principal payments':
							'The debt falls by the same amount each year, so the payments fall by the saved interest, also the same amount each year.',
						'Annuity loan':
							'All payments are equal. The debt falls faster every year, as the saved interest becomes principal.'
					}[type],
					...(rateKnown
						? []
						: [
								{
									'Bullet loan, interest every year': `i = ${show(plan[0].payment)} / ${short(loan)} = ${percent(rate)}.`,
									'Bullet loan, interest at the end': `i = (${show(plan[years - 1].payment)} / ${short(loan)})^{1/${years}} − 1 = ${percent(rate)}.`,
									'Equal principal payments': `Principal is ${show(loan / years)} per year, so the first interest is ${show(firstInterest)}: i = ${percent(rate)}.`,
									'Annuity loan': `RBF(i, ${years}) = ${short(loan)} / ${show(plan[0].payment)} = ${show(loan / plan[0].payment, 4)}. Trying out rates leads to ${percent(rate)}.`
								}[type]
							])
				]
			};
		},

		annuity(rng, difficulty) {
			const loan = int(rng, 13, 96) * 1500;
			const rate = step(rng, 0.021, 0.081, 0.004);
			const years = int(rng, 5, 22);
			const payment = loan / annuityFactor(rate, years);
			const first = payment - loan * rate;
			if (difficulty === 'easy')
				return {
					question: `A loan of ${euro(loan)} at ${percent(rate)} is paid back in ${years} equal yearly payments. How large is each one, and how much of the first one is principal?`,
					fields: [
						euroField({
							id: 'payment',
							label: 'Yearly payment in €',
							german: 'Annuität',
							value: payment,
							mistakes: [
								{
									value: loan / years + loan * rate,
									note: 'That is with equal principal payments.'
								},
								{ value: payment / (1 + rate), note: 'The first payment is after one year.' },
								{ value: loan / years, note: 'You forgot the interest.' }
							]
						}),
						euroField({
							id: 'principal',
							label: 'Principal in the first year in €',
							german: 'Tilgung',
							value: first,
							scale: payment / 2,
							mistakes: [
								{ value: loan * rate, note: 'That is the interest.' },
								{ value: loan / years, note: 'The principal isn’t the same every year.' }
							]
						})
					],
					hint: annuityHint,
					explanation: [
						`RBF(${percent(rate)}, ${years}) = ${show(annuityFactor(rate, years), 4)}, so A = ${euro(payment)}.`,
						`Interest of the first year: ${short(loan)} · ${short(rate)} = ${euro(loan * rate)}. The rest is principal: ${euro(first)}.`
					]
				};
			const t = int(rng, 3, years - 1);
			const principal = first * (1 + rate) ** (t - 1);
			if (difficulty === 'medium')
				return {
					question: `An annuity loan of ${euro(loan)} at ${percent(rate)} runs for ${years} years. How much principal and how much interest does the payment of year ${t} contain?`,
					fields: [
						euroField({
							id: 'principal',
							label: 'Principal in €',
							german: 'Tilgung',
							value: principal,
							scale: payment,
							mistakes: [
								{ value: first, note: 'That is the first year.' },
								{
									value: first * (1 + rate) ** t,
									note: 'One year too many: T₁ belongs to year 1.'
								},
								{ value: payment - principal, note: 'That is the interest.' }
							]
						}),
						euroField({
							id: 'interest',
							label: 'Interest in €',
							german: 'Zinsen',
							value: payment - principal,
							scale: payment,
							mistakes: [
								{ value: loan * rate, note: 'That is the first year. The debt is smaller now.' },
								{ value: principal, note: 'That is the principal.' }
							]
						})
					],
					hint: annuityHint,
					explanation: [
						`A = ${euro(payment)} and T_{1} = A − K_{0} · i = ${euro(first)}.`,
						`The principal grows with the interest rate: T_{${t}} = ${show(first)} · ${short(1 + rate)}^{${t - 1}} = ${euro(principal)}.`,
						`The rest is interest: ${euro(payment - principal)}.`
					]
				};
			const [early, late] = [first, first * (1 + rate) ** t];
			return {
				question: `In an annuity loan, the principal is ${euro(early)} in year 1 and ${euro(late)} in year ${t + 1}. The loan runs for ${years} years. What is the interest rate, and how much was borrowed?`,
				fields: [
					rateField({
						id: 'rate',
						label: 'Interest rate in %',
						german: 'Zinssatz',
						value: rate,
						mistakes: [
							{
								value: (late / early - 1) / t,
								note: 'The principal grows with compound interest.'
							},
							{
								value: (late / early) ** (1 / (t + 1)) - 1,
								note: `There are only ${t} years between them.`
							}
						]
					}),
					euroField({
						id: 'loan',
						label: 'Loan in €',
						german: 'Kreditbetrag',
						value: loan,
						scale: loan * 4,
						mistakes: [{ value: early * years, note: 'The principal grows every year.' }]
					})
				],
				hint: formula('T_{t} = T_{1} · (1 + i)^{t−1}', 'K_{0} = T_{1} · ((1 + i)^{n} − 1) / i'),
				explanation: [
					`(1 + i)^{${t}} = ${show(late)} / ${show(early)} = ${show(late / early, 5)}, so i = ${percent(rate)}.`,
					`All principal payments together are the loan: ${show(early)} · (${short(1 + rate)}^{${years}} − 1) / ${short(rate)} = ${euro(loan)}.`
				]
			};
		},

		residual(rng, difficulty) {
			const loan = int(rng, 17, 118) * 2500;
			const rate = step(rng, 0.017, 0.053, 0.004);
			const start = pick(rng, [0.015, 0.025, 0.035, 0.045]);
			const payment = loan * (rate + start);
			const hint = formula(
				'K_{t} = K_{0} · (1 + i)^{t} − A · ((1 + i)^{t} − 1) / i',
				'n = −ln(1 − i · K_{0} / A) / ln(1 + i)'
			);
			if (difficulty === 'easy') {
				const years = pick(rng, [4, 6, 7, 8, 9, 11, 12]);
				const rest = residualDebt(loan, rate, payment, years);
				return {
					question: `You pay ${euro(payment)} at the end of each year for a loan of ${euro(loan)} at ${percent(rate)}. How much debt is left after ${years} payments?`,
					fields: [
						euroField({
							id: 'rest',
							label: 'Remaining debt in €',
							german: 'Restschuld',
							value: rest,
							mistakes: [
								{ value: loan - payment * years, note: 'Part of each payment is interest.' },
								{
									value: loan - loan * start * years,
									note: 'The principal grows every year, as the interest falls.'
								},
								{ value: loan - rest, note: 'That is what you have paid back.' }
							]
						})
					],
					hint,
					explanation: [
						`Without payments, the debt would be ${short(loan)} · ${short(1 + rate)}^{${years}} = ${euro(loan * (1 + rate) ** years)}.`,
						`The payments are worth ${euro(loan * (1 + rate) ** years - rest)} at that time.`,
						`Left: ${euro(rest)}.`
					]
				};
			}
			const n = -Math.log(1 - (rate * loan) / payment) / Math.log(1 + rate);
			if (difficulty === 'medium') {
				const most = Math.ceil(payment / 100) * 100;
				const exact = -Math.log(1 - (rate * loan) / most) / Math.log(1 + rate);
				const years = Math.ceil(exact);
				return {
					question: `You can pay at most ${euro(most)} per year for a loan of ${euro(loan)} at ${percent(rate)}. All payments should be equal. What is the shortest term in full years, and how much do you pay per year then?`,
					fields: [
						numberField({
							id: 'years',
							label: 'Years',
							german: 'Mindestlaufzeit',
							value: years,
							exact: true,
							mistakes: [
								{
									value: Math.floor(exact),
									note: 'The payments would be too high then. Round up.'
								},
								{ value: Math.ceil(loan / most), note: 'You forgot the interest.' }
							]
						}),
						euroField({
							id: 'payment',
							label: 'Yearly payment in €',
							german: 'Annuität',
							value: loan / annuityFactor(rate, years),
							mistakes: [
								{ value: most, note: 'As the term is rounded up, you pay a bit less.' },
								{
									value: loan / annuityFactor(rate, years - 1),
									note: 'That is more than you can pay.'
								}
							]
						})
					],
					hint,
					explanation: [
						`n = −ln(1 − ${short(rate)} · ${short(loan)} / ${short(most)}) / ln(${short(1 + rate)}) = ${show(exact)}, so ${years} years.`,
						`A = ${short(loan)} / ${show(annuityFactor(rate, years), 4)} = ${euro(loan / annuityFactor(rate, years))}.`
					]
				};
			}
			const years = Math.floor(n);
			const rest = residualDebt(loan, rate, payment, years);
			return {
				question: `A loan of ${euro(loan)} at ${percent(rate)} starts with a principal of ${percent(start)} in the first year, and the yearly payment stays the same. How many full payments are there, and how much has to be paid one year after the last full one to be free of debt?`,
				fields: [
					numberField({
						id: 'count',
						label: 'Full payments',
						german: 'Volle Annuitäten',
						value: years,
						exact: true,
						mistakes: [
							{ value: years + 1, note: 'The last one would be smaller. Round down.' },
							{ value: Math.floor(1 / start), note: 'The principal grows every year.' }
						]
					}),
					euroField({
						id: 'last',
						label: 'Last payment in €',
						german: 'Restzahlung',
						value: rest * (1 + rate),
						scale: loan,
						mistakes: [
							{ value: rest, note: 'It earns interest for one more year.' },
							{ value: payment, note: 'Less debt is left than that.' }
						]
					})
				],
				hint,
				explanation: [
					`The payment is ${short(loan)} · (${short(rate)} + ${short(start)}) = ${euro(payment)}.`,
					`n = ${show(n)}, so there are ${years} full payments.`,
					`After them, ${euro(rest)} are left. A year later, that is ${euro(rest * (1 + rate))}.`
				]
			};
		},

		'equal-principal'(rng, difficulty) {
			const years = int(rng, 5, 16);
			const principal = int(rng, 6, 48) * 250;
			const loan = principal * years;
			const rate = step(rng, 0.022, 0.082, 0.004);
			const hint = formula(
				'T = K_{0} / n',
				'Z_{t} = (K_{0} − (t − 1) · T) · i',
				'All interest: K_{0} · i · (n + 1) / 2'
			);
			const t = int(rng, 3, years - 1);
			const debt = loan - (t - 1) * principal;
			const payment = principal + debt * rate;
			const total = (loan * rate * (years + 1)) / 2;
			if (difficulty === 'easy')
				return {
					question: `A loan of ${euro(loan)} at ${percent(rate)} is paid back with equal principal over ${years} years. How high is the payment in year ${t}?`,
					fields: [
						euroField({
							id: 'payment',
							label: `Payment in year ${t} in €`,
							german: 'Annuität',
							value: payment,
							mistakes: [
								{ value: principal, note: 'The interest is missing.' },
								{ value: debt * rate, note: 'That is only the interest.' },
								{
									value: payment - principal * rate,
									note: `Before year ${t}, only ${t - 1} payments have been made.`
								},
								{ value: loan / annuityFactor(rate, years), note: 'That is an annuity loan.' }
							]
						})
					],
					hint,
					explanation: [
						`T = ${short(loan)} / ${years} = ${euro(principal)}. At the start of year ${t}, ${euro(debt)} are left.`,
						`A_{${t}} = ${short(principal)} + ${short(debt)} · ${short(rate)} = ${euro(payment)}.`
					]
				};
			if (difficulty === 'medium')
				return {
					question: `How much interest does a loan of ${euro(loan)} at ${percent(rate)} cost in total if it is paid back with equal principal over ${years} years? And how much more would it be if the whole loan was paid back at the end, with interest every year?`,
					fields: [
						euroField({
							id: 'interest',
							label: 'Interest in total in €',
							german: 'Gesamte Zinsen',
							value: total,
							mistakes: [
								{ value: (loan * rate * years) / 2, note: 'It is n + 1: the debt falls in steps.' },
								{ value: loan * rate * years, note: 'That is for a bullet loan.' }
							]
						}),
						euroField({
							id: 'more',
							label: 'Additional interest in €',
							german: 'Mehrkosten',
							value: loan * rate * years - total,
							mistakes: [{ value: loan * rate * years, note: 'Subtract the interest from before.' }]
						})
					],
					hint,
					explanation: [
						`The interest falls from ${euro(loan * rate)} to ${euro(principal * rate)}, on average ${euro(total / years)}. Over ${years} years: ${euro(total)}.`,
						`A bullet loan costs ${short(loan)} · ${short(rate)} · ${years} = ${euro(loan * rate * years)}, which is ${euro(loan * rate * years - total)} more.`
					]
				};
			const drop = principal * rate;
			return {
				question: `With equal principal payments, year 1 costs ${euro(principal + loan * rate)} and year 2 costs ${euro(principal + loan * rate - drop)}. The rate is ${percent(rate)}. How high is the loan, and how many years does it run?`,
				fields: [
					euroField({
						id: 'loan',
						label: 'Loan in €',
						german: 'Kreditbetrag',
						value: loan,
						mistakes: [
							{
								value: (principal + loan * rate) / rate,
								note: 'The first payment also contains principal.'
							}
						]
					}),
					numberField({
						id: 'years',
						label: 'Years',
						german: 'Laufzeit',
						value: years,
						exact: true,
						mistakes: []
					})
				],
				hint,
				explanation: [
					`The payment falls by the interest on one principal payment: T · i = ${euro(drop)}, so T = ${euro(principal)}.`,
					`The interest of year 1 is ${euro(loan * rate)}, so K_{0} = ${short(loan * rate, 2)} / ${short(rate)} = ${euro(loan)}.`,
					`n = ${short(loan)} / ${short(principal)} = ${years}.`
				]
			};
		},

		disagio(rng, difficulty) {
			const nominal = int(rng, 8, 57) * 1250;
			const discount = step(rng, 0.015, 0.06, 0.005);
			const paid = nominal * (1 - discount);
			const rate = step(rng, 0.021, 0.061, 0.005);
			const hint = formula(
				'Paid out: nominal amount · (1 − d)',
				'Interest and principal refer to the nominal amount',
				'Effective rate: payout = present value of all payments'
			);
			if (difficulty === 'easy')
				return {
					question: `You need ${euro(paid)} in cash. The bank keeps a discount of ${percent(discount)} of the nominal amount and charges ${percent(rate)} per year. Which nominal amount do you have to borrow, and how much interest is due after the first year?`,
					fields: [
						euroField({
							id: 'nominal',
							label: 'Nominal amount in €',
							german: 'Nominalbetrag',
							value: nominal,
							mistakes: [
								{
									value: paid * (1 + discount),
									note: 'The discount refers to the nominal amount. Divide by 1 − d.'
								}
							]
						}),
						euroField({
							id: 'interest',
							label: 'Interest in €',
							german: 'Zinsen',
							value: nominal * rate,
							mistakes: [
								{
									value: paid * rate,
									note: 'Interest refers to the nominal amount, not the payout.'
								}
							]
						})
					],
					hint,
					explanation: [
						`Nominal amount · (1 − ${short(discount)}) = ${short(paid, 2)}, so it is ${euro(nominal)}.`,
						`Interest: ${short(nominal)} · ${short(rate)} = ${euro(nominal * rate)}.`
					]
				};
			const years = difficulty === 'medium' ? int(rng, 3, 9) : 2;
			if (difficulty === 'medium') {
				const end = nominal * (1 + rate) ** years;
				const cost = (end / paid) ** (1 / years) - 1;
				return {
					question: `A loan with a nominal amount of ${euro(nominal)} is paid out with a discount of ${percent(discount)}. After ${years} years, everything is paid back at once, with compound interest of ${percent(rate)} per year. How much is that, and what is the effective rate?`,
					fields: [
						euroField({
							id: 'end',
							label: 'Payment at the end in €',
							german: 'Rückzahlung',
							value: end,
							mistakes: [
								{
									value: paid * (1 + rate) ** years,
									note: 'Interest refers to the nominal amount.'
								}
							]
						}),
						rateField({
							id: 'cost',
							label: 'Effective rate in %',
							german: 'Effektivzinssatz',
							value: cost,
							mistakes: [
								{ value: rate, note: 'The discount makes the loan more expensive.' },
								{ value: rate + discount / years, note: 'That is only a rough estimate.' }
							]
						})
					],
					hint,
					explanation: [
						`${short(nominal)} · ${short(1 + rate)}^{${years}} = ${euro(end)}.`,
						`Only ${euro(paid)} were paid out: i* = (${short(end, 2)} / ${short(paid, 2)})^{1/${years}} − 1 = ${percent(cost)}.`
					]
				};
			}
			const flows = [paid, -nominal * rate, -nominal * (1 + rate)];
			const cost = internalRate(flows.map((flow) => -flow));
			return {
				question: `A bullet loan with a nominal amount of ${euro(nominal)} is paid out with a discount of ${percent(discount)}. It costs ${percent(rate)} interest at the end of each year and is paid back after two years. What is the effective rate?`,
				fields: [
					rateField({
						id: 'cost',
						label: 'Effective rate in %',
						german: 'Effektivzinssatz',
						value: cost,
						mistakes: [
							{ value: rate, note: 'The discount makes the loan more expensive.' },
							{ value: rate / (1 - discount), note: 'The discount has to be earned back, too.' },
							{ value: rate + discount / 2, note: 'That is only a rough estimate.' }
						]
					})
				],
				hint: formula(
					'Payout = Z / q + (Z + nominal amount) / q²',
					'q² − a · q − b = 0: q = a / 2 + √(a² / 4 + b)'
				),
				explanation: [
					`With q = 1 + i*: ${short(paid, 2)} · q² − ${short(nominal * rate, 2)} · q − ${short(nominal * (1 + rate), 2)} = 0.`,
					`q² = ${show((nominal * rate) / paid, 6)} · q + ${show((nominal * (1 + rate)) / paid, 6)}, so q = ${show(1 + cost, 6)}.`,
					`The effective rate is ${percent(cost, 2)}.`
				]
			};
		},

		gaps(rng, difficulty) {
			const years = difficulty === 'easy' ? 2 : 3;
			const isHard = difficulty === 'hard';
			// Rates change every year, and the last payment is only the end on hard.
			let start = int(rng, 12, 58) * 1000;
			const rows = Array.from({ length: years }, (_, index) => {
				const rate = step(rng, 0.02, 0.075, 0.005);
				const isLast = isHard && index === years - 1;
				const principal = isLast ? start : Math.round((start * int(rng, 12, 38)) / 10_000) * 100;
				const row = { start, rate, interest: start * rate, principal };
				start -= principal;
				return { ...row, payment: row.interest + principal };
			});
			const pairs = [
				['rate', 'principal'],
				['rate', 'payment'],
				['interest', 'principal'],
				['interest', 'payment'],
				['principal', 'payment']
			] as const;
			type Column = 'start' | 'rate' | 'interest' | 'principal' | 'payment';
			const given = rows.map((_, index): readonly Column[] => {
				if (!isHard) return [...(index ? [] : (['start'] as const)), ...pick(rng, pairs)];
				if (index === 0) return ['rate', 'interest'];
				return index === 1 ? ['start', ...pick(rng, pairs)] : ['payment'];
			});
			const head: [Column, string][] = [
				['start', 'Debt before'],
				['rate', 'Rate in %'],
				['interest', 'Interest'],
				['principal', 'Principal'],
				['payment', 'Payment']
			];
			const solve = (row: (typeof rows)[number], index: number) => {
				const known = given[index];
				const lines: string[] = [];
				if (isHard && index === 0)
					lines.push(
						`K_{0} = ${short(row.interest)} / ${short(row.rate)} = ${euro(row.start)}`,
						`T_{1} = ${short(row.start)} − ${short(rows[1].start)} = ${euro(row.principal)}`
					);
				else if (!known.includes('start'))
					lines.push(
						`K_{${index}} = ${short(rows[index - 1].start)} − ${short(rows[index - 1].principal)} = ${euro(row.start)}`
					);
				if (isHard && index === 2) lines.push('the last principal is the whole debt');
				if (!known.includes('interest'))
					lines.push(
						known.includes('rate')
							? `Z_{${index + 1}} = ${short(row.start)} · ${short(row.rate)} = ${euro(row.interest)}`
							: `Z_{${index + 1}} = ${short(row.payment)} − ${short(row.principal)} = ${euro(row.interest)}`
					);
				if (!known.includes('rate'))
					lines.push(
						`i_{${index + 1}} = ${short(row.interest)} / ${short(row.start)} = ${percent(row.rate)}`
					);
				if (known.includes('payment') && !known.includes('principal') && !(isHard && index === 2))
					lines.push(
						`T_{${index + 1}} = ${short(row.payment)} − ${short(row.interest)} = ${euro(row.principal)}`
					);
				if (!known.includes('payment'))
					lines.push(
						`A_{${index + 1}} = ${short(row.interest)} + ${short(row.principal)} = ${euro(row.payment)}`
					);
				return `Year ${index + 1}: ${lines.join(', ')}.`;
			};
			return {
				question: isHard
					? 'Parts of this repayment plan are lost. The rate changes every year, and there is no debt left after year 3. Fill in the gaps. How large is the repayment rate in year 2, which is the principal relative to the debt before?'
					: 'Parts of this repayment plan are lost. The rate changes every year. Fill in the gaps.',
				tables: [
					{
						head: ['Year', ...head.map(([, label]) => label)],
						rows: rows.map((row, index) => [
							String(index + 1),
							...head.map(([key, label]) => {
								if (given[index].includes(key))
									return key === 'rate' ? short(row.rate * 100) : show(row[key]);
								const common = { id: `${key}-${index + 1}`, label: `${label}, year ${index + 1}` };
								return key === 'rate'
									? rateField({ ...common, value: row.rate })
									: euroField({ ...common, value: row[key], scale: row.start / 50 });
							})
						])
					}
				],
				...(isHard && {
					fields: [
						rateField({
							id: 'repayment',
							label: 'Repayment rate in year 2 in %',
							german: 'Tilgungssatz',
							value: rows[1].principal / rows[1].start,
							mistakes: [
								{ value: rows[1].rate, note: 'That is the interest rate.' },
								{
									value: rows[1].principal / rows[0].start,
									note: 'It refers to the debt at the start of year 2.'
								}
							]
						})
					]
				}),
				hint: planHint,
				explanation: [
					...rows.map(solve),
					...(isHard
						? [
								`Repayment rate: ${short(rows[1].principal)} / ${short(rows[1].start)} = ${percent(rows[1].principal / rows[1].start, 2)}.`
							]
						: [])
				]
			};
		},

		...quizGenerators<'basics'>({
			basics: {
				easy: [
					{
						text: 'What is an annuity in a repayment plan?',
						answer: 'Interest and principal of a period together',
						wrong: [
							'Only the interest of a period',
							'Only the principal of a period',
							'The debt that is left'
						],
						why: 'A_{t} = Z_{t} + T_{t} holds for every kind of loan, even if the payments differ.'
					},
					{
						text: 'What stays the same every year with Ratentilgung?',
						answer: 'The principal',
						wrong: ['The whole payment', 'The interest', 'The debt'],
						why: 'As the debt falls, the interest and the payments fall, too. With Annuitätentilgung, the whole payment stays the same.'
					},
					{
						text: 'With which kinds of loans is nothing paid back before the last year?',
						correct: ['Bullet loan with yearly interest', 'Bullet loan with interest at the end'],
						wrong: ['Annuity loan', 'Loan with equal principal payments'],
						why: 'Both are endfällig. The difference is only whether the interest is paid each year or added to the debt.'
					}
				],
				medium: [
					{
						text: 'Which statements about an annuity loan are true?',
						correct: [
							'The interest part falls every year',
							'The principal grows by the factor 1 + i every year'
						],
						wrong: [
							'The debt falls by the same amount every year',
							'The principal grows by the same amount every year',
							'The payment falls every year'
						],
						why: 'The saved interest becomes principal: T_{t+1} = T_{t} + T_{t} · i.'
					},
					{
						text: 'The rate, the loan and the term are the same. Which kind costs the most interest in total?',
						answer: 'Bullet loan with interest at the end',
						wrong: [
							'Bullet loan with yearly interest',
							'Annuity loan',
							'Loan with equal principal payments'
						],
						why: 'The longer the debt stays high, the more interest it costs. Here, it even grows.'
					},
					{
						text: 'All kinds of loans have the same rate as the market. How do their net present values differ for the borrower?',
						answer: 'Not at all, all of them are zero',
						wrong: [
							'The annuity loan has the highest one',
							'The one with the lowest interest in total is the best',
							'Bullet loans have a negative one'
						],
						why: 'Discounted with the loan’s own rate, all payments together are worth exactly the loan. More interest in total only pays for using the money longer.'
					}
				],
				hard: [
					{
						text: 'The Tilgungssatz compares the principal with the debt before it. What is it in year t of n with equal principal payments?',
						answer: '1 / (n − t + 1)',
						wrong: ['1 / n', 't / n', '1 / (n − t)'],
						why: 'Before payment t, n − t + 1 equal payments are left, and it is one of them. In the last year, it is 100%.'
					},
					{
						text: 'The rate of an annuity loan rises at the same loan and term. What happens?',
						correct: ['The payment rises', 'The principal of the first year falls'],
						wrong: [
							'The principal of the last year falls',
							'The principal payments add up to more than before'
						],
						why: 'T_{1} = K_{0} · i / ((1 + i)^{n} − 1) falls with i. As the principal payments still add up to the loan, but grow faster, the last ones are higher.'
					},
					{
						text: 'The first payment of a loan with yearly payments is only as high as its interest, and it never changes. What happens to the debt?',
						answer: 'It stays the same forever',
						wrong: [
							'It is paid back after 1 / i years',
							'It grows with compound interest',
							'It falls more slowly every year'
						],
						why: 'Without principal, the payments are a perpetuity: K_{0} = A / i.'
					}
				]
			}
		})
	}
};
