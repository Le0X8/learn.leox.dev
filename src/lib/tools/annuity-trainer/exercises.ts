import { annuityFactor, savingsFactor } from '#lib/finance/math.js';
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

const factors = formula(
	'Present value: K_{0} = R · RBF(i, n)',
	'RBF(i, n) = ((1 + i)^{n} − 1) / ((1 + i)^{n} · i)',
	'Paid at the start of each period: multiply by (1 + i)'
);
const perpetuityHint = formula(
	'At the end of each period: K_{0} = R / i',
	'At the start of each period: K_{0} = R · (1 + i) / i'
);

type Kind = 'present-value' | 'savings' | 'perpetuity' | 'shifted' | 'payout-count' | 'basics';

export const annuityTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'annuity-trainer',
	kinds: {
		'present-value': 'Present value of an annuity',
		savings: 'Regular saving',
		perpetuity: 'Perpetuities',
		shifted: 'Payments that start later',
		'payout-count': 'How long does the money last?',
		basics: 'Terms and relations'
	},
	difficulties: {
		easy: 'One factor',
		medium: 'Payments at the start of a period, or another unknown',
		hard: 'Several phases'
	},
	targetSeconds: {
		'present-value': 75,
		savings: 80,
		perpetuity: 50,
		shifted: 90,
		'payout-count': 80,
		basics: 25
	},
	generators: {
		'present-value'(rng, difficulty) {
			const rate = step(rng, 0.018, 0.074, 0.004);
			const years = int(rng, 6, 24);
			const payment = int(rng, 7, 95) * 100;
			const factor = annuityFactor(rate, years);
			const value = payment * factor;
			if (difficulty === 'easy')
				return {
					question: `You receive ${euro(payment)} at the end of each of the next ${years} years. The rate is ${percent(rate)}. What are the annuity factor and the present value?`,
					fields: [
						numberField({
							id: 'factor',
							label: 'Annuity factor, four decimals',
							german: 'Rentenbarwertfaktor (RBF)',
							value: factor,
							decimals: 4,
							mistakes: [
								{
									value: savingsFactor(rate, years),
									note: 'That is the factor for the final value.'
								},
								{ value: 1 / factor, note: 'That is the reciprocal, the loan factor (ANF).' },
								{ value: factor * (1 + rate), note: 'The payments come at the end of the year.' }
							]
						}),
						euroField({
							id: 'value',
							label: 'Present value in €',
							german: 'Rentenbarwert',
							value,
							mistakes: [
								{ value: payment * years, note: 'That is the sum without interest.' },
								{
									value: payment * savingsFactor(rate, years),
									note: 'That is the value after the last payment.'
								}
							]
						})
					],
					hint: factors,
					explanation: [
						`RBF = (${short(1 + rate)}^{${years}} − 1) / (${short(1 + rate)}^{${years}} · ${short(rate)}) = ${show(factor, 4)}.`,
						`K_{0} = ${short(payment)} · ${show(factor, 4)} = ${euro(value)}. It has to be below ${years} · ${short(payment)} = ${euro(years * payment)}.`
					]
				};
			if (difficulty === 'medium') {
				const monthly = int(rng, 11, 49) * 10;
				const nominal = pick(rng, [0.018, 0.024, 0.036, 0.042, 0.048]);
				const months = int(rng, 4, 17) * 12;
				const rent = monthly * annuityFactor(nominal / 12, months) * (1 + nominal / 12);
				return {
					question: `A pension pays ${euro(monthly)} at the start of each month for ${months / 12} years. The rate is a nominal ${percent(nominal)} per year, with interest every month. How much money does it take at the time of the first payment?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Capital in €',
							german: 'Barwert der vorschüssigen Rente',
							value: rent,
							mistakes: [
								{
									value: rent / (1 + nominal / 12),
									note: 'That is for payments at the end of each month.'
								},
								{ value: monthly * months, note: 'That is the sum without interest.' },
								{
									value: monthly * 12 * annuityFactor(nominal, months / 12),
									note: 'The payments are monthly, so calculate in months.'
								}
							]
						})
					],
					hint: factors,
					explanation: [
						`Monthly rate: ${percent(nominal)} / 12 = ${percent(nominal / 12)}. There are ${months} payments, RBF = ${show(annuityFactor(nominal / 12, months), 4)}.`,
						`The payments come one month earlier than with an ordinary annuity, so multiply by ${short(1 + nominal / 12, 6)}: ${euro(rent)}.`
					]
				};
			}
			const capital = int(rng, 41, 187) * 1000;
			const end = capital / factor;
			const start = end / (1 + rate);
			return {
				question: `You have ${euro(capital)} and want to use it up in ${years} equal yearly payments. The rate is ${percent(rate)}. How large are the payments if each one comes at the end of a year, and if each one comes at the start?`,
				fields: [
					euroField({
						id: 'end',
						label: 'At the end, in €',
						german: 'Nachschüssig',
						value: end,
						mistakes: [
							{ value: start, note: 'That is for payments at the start.' },
							{ value: capital * rate, note: 'That is only the interest, the capital would stay.' },
							{ value: capital / years, note: 'You forgot the interest.' }
						]
					}),
					euroField({
						id: 'start',
						label: 'At the start, in €',
						german: 'Vorschüssig',
						value: start,
						mistakes: [
							{ value: end, note: 'That is for payments at the end.' },
							{
								value: end * (1 + rate),
								note: 'They come earlier, so they have less time to earn interest and have to be smaller.'
							}
						]
					})
				],
				hint: factors,
				explanation: [
					`RBF(${percent(rate)}, ${years}) = ${show(factor, 4)}.`,
					`At the end: R = ${short(capital)} / ${show(factor, 4)} = ${euro(end)}.`,
					`At the start, every payment comes a year earlier: ${short(end, 2)} / ${short(1 + rate)} = ${euro(start)}.`
				]
			};
		},

		savings(rng, difficulty) {
			const rate = step(rng, 0.018, 0.066, 0.004);
			const payment = int(rng, 4, 38) * 60;
			const hint = formula(
				'Value at the last payment: K_{n} = R · REF(i, n)',
				'REF(i, n) = ((1 + i)^{n} − 1) / i = RBF(i, n) · (1 + i)^{n}'
			);
			if (difficulty === 'easy') {
				const years = int(rng, 5, 19);
				const value = payment * savingsFactor(rate, years);
				return {
					question: `You save ${euro(payment)} at the end of each year for ${years} years, at ${percent(rate)} per year. How much do you have right after the last payment?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Savings in €',
							german: 'Rentenendwert',
							value,
							mistakes: [
								{
									value: payment * annuityFactor(rate, years),
									note: 'That is the value today, not at the end.'
								},
								{ value: value * (1 + rate), note: 'The last payment hasn’t earned interest yet.' },
								{ value: payment * years, note: 'You forgot the interest.' }
							]
						})
					],
					hint,
					explanation: [
						`REF = (${short(1 + rate)}^{${years}} − 1) / ${short(rate)} = ${show(savingsFactor(rate, years), 4)}.`,
						`K_{${years}} = ${short(payment)} · ${show(savingsFactor(rate, years), 4)} = ${euro(value)}.`
					]
				};
			}
			const first = int(rng, 21, 36);
			const last = pick(rng, [58, 60, 62, 63, 64, 67]);
			const count = last - first + 1;
			const saved = payment * savingsFactor(rate, count);
			const saving = `Someone saves ${euro(payment)} on every birthday, from the ${ordinal(first)} to the ${ordinal(last)}, at ${percent(rate)} per year.`;
			if (difficulty === 'medium')
				return {
					question: `${saving} How many payments are there, and how much money is there on the last of these birthdays?`,
					fields: [
						numberField({
							id: 'count',
							label: 'Number of payments',
							german: 'Anzahl der Raten',
							value: count,
							exact: true,
							mistakes: [{ value: count - 1, note: 'Both the first and the last birthday count.' }]
						}),
						euroField({
							id: 'value',
							label: 'Savings in €',
							german: 'Rentenendwert',
							value: saved,
							mistakes: [
								{
									value: payment * savingsFactor(rate, count - 1),
									note: 'One payment is missing.'
								},
								{ value: saved * (1 + rate), note: 'The last payment hasn’t earned interest yet.' }
							]
						})
					],
					hint,
					explanation: [
						`${last} − ${first} + 1 = ${count} payments.`,
						`At the time of the last payment: ${short(payment)} · (${short(1 + rate)}^{${count}} − 1) / ${short(rate)} = ${euro(saved)}.`
					]
				};
			const later = pick(rng, [0.018, 0.03, 0.036, 0.042]);
			const pension = (capital: number) => (capital * (later / 12)) / (1 + later / 12);
			const delay = int(rng, 3, 9);
			const lessSaved = payment * savingsFactor(rate, count - delay);
			return {
				question: `${saving} From the last birthday on, only the interest is paid out at the start of each month, forever. The nominal rate is then ${percent(later)} per year, with interest every month. How high is the pension, and by how many percent does it change if saving starts ${delay} years later?`,
				fields: [
					euroField({
						id: 'pension',
						label: 'Monthly pension in €',
						german: 'Monatliche vorschüssige Rente',
						value: pension(saved),
						mistakes: [
							{
								value: (saved * later) / 12,
								note: 'That is paid at the end of the month. The first payment is made right away.'
							},
							{ value: pension(saved) * 12, note: 'That is per year.' },
							{
								value: (saved * ((1 + later) ** (1 / 12) - 1)) / (1 + later) ** (1 / 12),
								note: 'The rate is nominal, so divide it by 12.'
							}
						]
					}),
					rateField({
						id: 'change',
						label: 'Change in %',
						german: 'Prozentuale Veränderung',
						value: lessSaved / saved - 1,
						decimals: 2,
						mistakes: [
							{ value: saved / lessSaved - 1, note: 'Compare with the original pension.' },
							{ value: -delay / count, note: 'The first payments earn the most interest.' }
						]
					})
				],
				hint: formula(
					'Saving: K_{n} = R · ((1 + i)^{n} − 1) / i',
					'Perpetuity at the start of each period: K = R · (1 + i) / i'
				),
				explanation: [
					`${count} payments grow to ${short(payment)} · ${show(savingsFactor(rate, count), 4)} = ${euro(saved)}.`,
					`With ${percent(later / 12)} per month: R = K · i / (1 + i) = ${euro(pension(saved))}.`,
					`${count - delay} payments only grow to ${euro(lessSaved)}. The pension is proportional to that: ${short(lessSaved, 2)} / ${short(saved, 2)} − 1 = ${percent(lessSaved / saved - 1, 2)}.`
				]
			};
		},

		perpetuity(rng, difficulty) {
			const rate = step(rng, 0.016, 0.076, 0.003);
			const payment = int(rng, 6, 88) * 125;
			if (difficulty === 'easy') {
				const isStart = rng() < 0.5;
				const value = (payment / rate) * (isStart ? 1 + rate : 1);
				return {
					question: `A nature reserve receives a gift that pays out ${euro(payment)} per year forever, for the first time ${isStart ? 'today' : 'in one year'}. The rate is ${percent(rate)}. How much money does it need today?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Capital in €',
							german: 'Barwert der ewigen Rente',
							value,
							mistakes: [
								{
									value: isStart ? payment / rate : (payment / rate) * (1 + rate),
									note: isStart
										? 'The first payment is made today, so it has to be available in addition.'
										: 'The first payment is only made in one year.'
								},
								{ value: payment / rate / (1 + rate), note: 'That is the value a year before.' },
								{ value: payment * rate, note: 'Divide by the rate.' }
							]
						})
					],
					hint: perpetuityHint,
					explanation: [
						'The capital stays, as only its interest is paid out.',
						isStart
							? `K_{0} = ${short(payment)} · ${short(1 + rate)} / ${short(rate)} = ${euro(value)}, which is the first payment plus R / i.`
							: `K_{0} = ${short(payment)} / ${short(rate)} = ${euro(value)}.`
					]
				};
			}
			if (difficulty === 'medium') {
				const capital = int(rng, 31, 97) * 1100;
				const difference = capital * rate - (capital * rate) / (1 + rate);
				return {
					question: `You have ${euro(capital)} for a perpetuity at ${percent(rate)} per year. How high are the payments if they start in one year, and how much lower are they if they start today?`,
					fields: [
						euroField({
							id: 'payment',
							label: 'Payment from next year on, in €',
							german: 'Nachschüssige Rate',
							value: capital * rate,
							mistakes: [
								{ value: (capital * rate) / (1 + rate), note: 'That is the payment from today on.' }
							]
						}),
						euroField({
							id: 'difference',
							label: 'Difference in €',
							german: 'Unterschied zur vorschüssigen Rate',
							value: difference,
							scale: capital * rate * 0.1,
							mistakes: [
								{
									value: (capital * rate) / (1 + rate),
									note: 'That is the payment itself. Subtract it from the other one.'
								},
								{
									value: capital * rate * rate,
									note: 'Divide by 1 + i instead of multiplying by i.'
								}
							]
						})
					],
					hint: perpetuityHint,
					explanation: [
						`From next year on: ${short(capital)} · ${short(rate)} = ${euro(capital * rate)}.`,
						`From today on: ${short(capital)} · ${short(rate)} / ${short(1 + rate)} = ${euro((capital * rate) / (1 + rate))}.`,
						`The difference is K_{0} · i² / (1 + i) = ${euro(difference)}. This equation also gives the rate if only the difference is known.`
					]
				};
			}
			const every = pick(rng, [2, 3, 5]);
			const period = (1 + rate) ** every - 1;
			const value = payment / period;
			return {
				question: `A perpetuity pays ${euro(payment)} every ${every} years, for the first time in ${every} years. The rate is ${percent(rate)} per year. What is it worth today, and which yearly payment from next year on has the same value?`,
				fields: [
					euroField({
						id: 'value',
						label: 'Present value in €',
						german: 'Barwert',
						value,
						mistakes: [
							{ value: payment / rate, note: 'That is for a payment every year.' },
							{
								value: payment / (every * rate),
								note: 'Use the equivalent rate for the whole period, with compound interest.'
							},
							{ value: value * (1 + period), note: 'The first payment isn’t made today.' }
						]
					}),
					euroField({
						id: 'yearly',
						label: 'Yearly payment in €',
						german: 'Äquivalente jährliche Rate',
						value: value * rate,
						mistakes: [
							{
								value: payment / every,
								note: 'Yearly payments come earlier, so a smaller one has the same value.'
							}
						]
					})
				],
				hint: formula('Rate for k years: i_{k} = (1 + i)^{k} − 1', 'K_{0} = R / i_{k}'),
				explanation: [
					`Calculate in periods of ${every} years: ${short(1 + rate)}^{${every}} − 1 = ${percent(period)}.`,
					`K_{0} = ${short(payment)} / ${short(period, 6)} = ${euro(value)}.`,
					`Per year, that is worth K_{0} · i = ${euro(value * rate)}.`
				]
			};
		},

		shifted(rng, difficulty) {
			const rate = step(rng, 0.018, 0.066, 0.004);
			const payment = int(rng, 8, 64) * 50;
			const count = int(rng, 4, 11);
			const first = int(rng, 3, 7);
			const factor = annuityFactor(rate, count);
			const hint = formula(
				'R · RBF(i, n) is the value one period before the first payment',
				'Move it with (1 + i)^{±periods}'
			);
			if (difficulty === 'easy') {
				const value = (payment * factor) / (1 + rate) ** (first - 1);
				return {
					question: `${count} yearly payments of ${euro(payment)} start at t = ${first}. The rate is ${percent(rate)}. What are they worth at t = 0?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Present value in €',
							german: 'Barwert',
							value,
							mistakes: [
								{
									value: (payment * factor) / (1 + rate) ** first,
									note: `The factor gives the value at t = ${first - 1}, one period before the first payment.`
								},
								{ value: payment * factor, note: `That is the value at t = ${first - 1}.` },
								{
									value: payment * annuityFactor(rate, first + count - 1),
									note: 'That includes payments in the first years.'
								}
							]
						})
					],
					hint,
					explanation: [
						`${short(payment)} · RBF(${percent(rate)}, ${count}) = ${euro(payment * factor)} is the value at t = ${first - 1}.`,
						`Discounted over ${first - 1} years: ${euro(value)}.`
					]
				};
			}
			if (difficulty === 'medium') {
				const later = payment + int(rng, 3, 12) * 50;
				const more = int(rng, 5, 12);
				const [a, b] = [
					payment * factor,
					(later * annuityFactor(rate, more)) / (1 + rate) ** count
				];
				return {
					question: `You receive ${euro(payment)} at the end of each of the next ${count} years, and then ${euro(later)} at the end of each of the ${more} years after that. The rate is ${percent(rate)}. What is all of it worth today?`,
					fields: [
						euroField({
							id: 'value',
							label: 'Present value in €',
							german: 'Barwert',
							value: a + b,
							mistakes: [
								{
									value: a + b * (1 + rate) ** count,
									note: 'The second part has to be discounted to today.'
								},
								{
									value: a + b / (1 + rate),
									note: `The factor gives the value at t = ${count}, so discount over ${count} years.`
								},
								{ value: a, note: 'The second part is missing.' }
							]
						})
					],
					hint,
					explanation: [
						`First part: ${short(payment)} · RBF(${percent(rate)}, ${count}) = ${euro(a)}.`,
						`Second part at t = ${count}: ${short(later)} · RBF(${percent(rate)}, ${more}) = ${euro(b * (1 + rate) ** count)}. Discounted over ${count} years: ${euro(b)}.`,
						`Together: ${euro(a + b)}.`
					]
				};
			}
			const horizon = first + count + int(rng, 2, 5);
			const yearly = Math.exp(rate) - 1;
			const early = count + 2;
			const [saved, other] = [
				payment * savingsFactor(yearly, early) * (1 + yearly) ** (horizon - early),
				Math.round((payment * int(rng, 125, 165)) / 5000) * 50
			];
			const late =
				other * savingsFactor(yearly, count) * (1 + yearly) ** (horizon - first - count + 1);
			return {
				question: `Mira saves ${euro(payment)} at the end of each of the first ${early} years. Jonte saves ${euro(other)} each year, ${count} times, starting at t = ${first}. Both get continuous interest of ${percent(rate)} per year. How much do they have at t = ${horizon}, and who has more?`,
				fields: [
					euroField({
						id: 'mira',
						label: 'Mira in €',
						value: saved,
						mistakes: [
							{
								value: payment * savingsFactor(rate, early) * (1 + rate) ** (horizon - early),
								note: 'Interest is continuous, so use the effective rate.'
							},
							{
								value: payment * savingsFactor(yearly, early),
								note: `That is the value after the last payment. Move it to t = ${horizon}.`
							}
						]
					}),
					euroField({
						id: 'jonte',
						label: 'Jonte in €',
						value: late,
						mistakes: [
							{
								value: late * (1 + yearly),
								note: `The last payment is at t = ${first + count - 1}.`
							},
							{
								value: late / (1 + yearly),
								note: `The last payment is at t = ${first + count - 1}.`
							}
						]
					}),
					{
						id: 'more',
						label: 'Who has more?',
						format: choice(['Mira', 'Jonte']),
						answer: saved > late ? 'Mira' : 'Jonte'
					}
				],
				hint: formula(
					'Effective rate: i* = e^{i} − 1',
					'Value at the last payment: R · ((1 + i*)^{n} − 1) / i*'
				),
				explanation: [
					`The effective rate is e^{${short(rate)}} − 1 = ${percent(yearly)}.`,
					`Mira: ${euro(payment * savingsFactor(yearly, early))} at t = ${early}, and ${euro(saved)} after ${horizon - early} more years.`,
					`Jonte: ${euro(other * savingsFactor(yearly, count))} at t = ${first + count - 1}, and ${euro(late)} after ${horizon - first - count + 1} more years.`,
					'The point in time doesn’t matter for the comparison: moving both changes them by the same factor.'
				]
			};
		},

		'payout-count'(rng, difficulty) {
			const rate = step(rng, 0.018, 0.058, 0.004);
			const hint = formula(
				'n = −ln(1 − i · K_{0} / R) / ln(1 + i)',
				'Only if R > i · K_{0}, or else the money lasts forever'
			);
			const countOf = (capital: number, payment: number) =>
				-Math.log(1 - (rate * capital) / payment) / Math.log(1 + rate);
			if (difficulty === 'hard') {
				const old = int(rng, 6, 48) * 2500;
				const capital = (old * (1 + rate)) / rate;
				const payment = Math.round((old * (1 + rate) * int(rng, 112, 145)) / 1e5) * 1000;
				const n = countOf(capital, payment);
				return {
					question: `A fund can pay out ${euro(old)} per year forever at ${percent(rate)}, starting today. Instead, ${euro(payment)} per year are to be paid out, starting in one year. How much money is in the fund, and how many full payments are possible?`,
					fields: [
						euroField({
							id: 'capital',
							label: 'Capital in €',
							german: 'Stiftungsvermögen',
							value: capital,
							mistakes: [
								{
									value: old / rate,
									note: 'The first payment is made today, so multiply by 1 + i.'
								}
							]
						}),
						numberField({
							id: 'count',
							label: 'Full payments',
							german: 'Volle Raten',
							value: Math.floor(n),
							exact: true,
							mistakes: [
								{
									value: Math.ceil(n),
									note: 'The money isn’t enough for the last one. Round down.'
								},
								{ value: Math.floor(capital / payment), note: 'You forgot the interest.' }
							]
						})
					],
					hint,
					explanation: [
						`K_{0} = ${short(old)} · ${short(1 + rate)} / ${short(rate)} = ${euro(capital)}.`,
						`i · K_{0} = ${euro(rate * capital)} is less than the new payment, so the money runs out at some point.`,
						`n = −ln(1 − ${short(rate * capital, 2)} / ${short(payment)}) / ln(${short(1 + rate)}) = ${show(n)}, so ${Math.floor(n)} full payments.`
					]
				};
			}
			const capital = int(rng, 22, 140) * 1500;
			const wanted = int(rng, 7, 26);
			const payment = Math.round(capital / annuityFactor(rate, wanted + 0.4) / 10) * 10;
			const n = countOf(capital, payment);
			const isEasy = difficulty === 'easy';
			return {
				question: `You take ${euro(payment)} from ${euro(capital)} at the end of each year. The rest earns ${percent(rate)}. ${isEasy ? 'What does the formula give for the number of payments?' : 'How many full payments are possible, and from which yearly payment on does the money last forever?'}`,
				fields: isEasy
					? [
							numberField({
								id: 'count',
								label: 'Number of payments, two decimals',
								german: 'Anzahl der Raten',
								value: n,
								mistakes: [
									{ value: capital / payment, note: 'You forgot the interest.' },
									{
										value: Math.log(1 + (rate * capital) / payment) / Math.log(1 + rate),
										note: 'That is for saving. When the money is used up, it is 1 − i · K / R.'
									}
								]
							})
						]
					: [
							numberField({
								id: 'count',
								label: 'Full payments',
								german: 'Volle Raten',
								value: Math.floor(n),
								exact: true,
								mistakes: [
									{
										value: Math.ceil(n),
										note: 'The money isn’t enough for the last one. Round down.'
									},
									{ value: Math.floor(capital / payment), note: 'You forgot the interest.' }
								]
							}),
							euroField({
								id: 'limit',
								label: 'Highest payment that never ends, in €',
								german: 'Rate der ewigen Rente',
								value: capital * rate,
								mistakes: [
									{
										value: (capital * rate) / (1 + rate),
										note: 'That is for payments at the start of each year.'
									}
								]
							})
						],
				hint,
				explanation: [
					`i · K_{0} / R = ${short(rate * capital, 2)} / ${short(payment)} = ${short((rate * capital) / payment)}.`,
					`n = −ln(1 − ${short((rate * capital) / payment)}) / ln(${short(1 + rate)}) = ${show(n)}.`,
					...(isEasy
						? []
						: [
								`Round down: ${Math.floor(n)} full payments. Up to ${euro(capital * rate)}, the interest is enough, and the capital stays.`
							])
				]
			};
		},

		...quizGenerators<'basics'>({
			basics: {
				easy: [
					{
						text: 'What does nachschüssig mean for an annuity?',
						answer: 'Payments come at the end of each period',
						wrong: [
							'Payments come at the start of each period',
							'The first payment is larger than the others',
							'Payments go on forever'
						],
						why: 'Vorschüssig is the opposite: payments at the start of each period (annuity due).'
					},
					{
						text: 'What does every annuity (Rente) have?',
						correct: ['Payments of the same size', 'The same time between all payments'],
						wrong: [
							'The same present value for each payment',
							'A last payment',
							'A payment at t = 0'
						],
						why: 'Later payments have a smaller present value. A perpetuity (ewige Rente) has no last payment.'
					},
					{
						text: 'The interest rate rises. What happens to the present value of an annuity?',
						answer: 'It falls',
						wrong: ['It rises', 'It stays the same', 'It depends on the size of the payments'],
						why: 'Every payment is discounted more strongly. The annuity factor falls with i and rises with n.'
					}
				],
				medium: [
					{
						text: 'Which statements about the annuity factor RBF(i, n) with i > 0 are true?',
						correct: [
							'It is smaller than n',
							'It is always smaller than 1 / i',
							'It rises with every further payment'
						],
						wrong: ['It rises with the interest rate', 'It gives the value at t = n'],
						why: 'Without interest, it would be n. With more and more payments, it gets closer to 1 / i, the factor of a perpetuity.'
					},
					{
						text: 'The first payment of an ordinary annuity is at t = 5. Which point in time does R · RBF(i, n) refer to?',
						answer: 't = 4',
						wrong: ['t = 0', 't = 5', 't = 5 + n'],
						why: 'It is always the value one period before the first payment. To get to t = 0, discount over 4 more periods.'
					},
					{
						text: 'Someone pays the present value of an annuity and receives its payments. What is the net present value of both together?',
						answer: 'Zero',
						wrong: [
							'The sum of all payments',
							'The interest of all periods',
							'The present value of the last payment'
						],
						why: 'The annuity and its present value are financially equivalent (äquivalent).'
					}
				],
				hard: [
					{
						text: 'A perpetuity pays R from t = m on. By which factor is R multiplied to get the value at t = 0?',
						answer: '1 / (i · (1 + i)^{m−1})',
						wrong: ['1 / (i · (1 + i)^{m})', '(1 + i)^{m−1} / i', '1 / i − m'],
						why: '1 / i gives the value at t = m − 1, which is then discounted over m − 1 periods.'
					},
					{
						text: 'Two annuities at the same rate are combined into one series of payments. What is true?',
						correct: [
							'The present values add up',
							'The final values at the same point in time add up'
						],
						wrong: [
							'The annuity factors have to be multiplied',
							'It only works if both have the same number of payments',
							'It only works if both start at the same time'
						],
						why: 'Present values are sums of discounted payments, so they can be added and subtracted for any series. That is also why a long annuity can be split into parts.'
					},
					{
						text: 'Why does the sum of infinitely many discounted payments have a finite value?',
						answer: 'It is a geometric series with a factor below 1',
						wrong: [
							'Payments after 100 years are not counted',
							'The payments themselves become smaller and smaller',
							'Interest is only added a limited number of times'
						],
						why: 'Each payment is worth 1 / (1 + i) of the one before. For i > 0, the sum approaches R / i.'
					},
					{
						text: 'You compare two savings plans with the same rate. At t = 10, plan A is worth more than plan B. Which statement is true?',
						answer: 'A is also worth more at every other point in time',
						wrong: [
							'At t = 0, it can be the other way round',
							'It is only true after t = 10',
							'It is only true if both have paid in the same amount'
						],
						why: 'Moving both values multiplies them by the same positive factor (1 + i)^{s}, which doesn’t change the order.'
					}
				]
			}
		})
	}
};

function ordinal(n: number): string {
	const suffix = n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
	return `${n}${suffix}`;
}
