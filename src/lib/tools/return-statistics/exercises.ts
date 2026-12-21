import { numberField, percent, rateField, short, show, step } from '#lib/finance/numbers.js';
import { formula, type FinanceVisual } from '#lib/finance/visual.js';
import { int, pick, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

export const mean = (values: readonly number[]) =>
	values.reduce((a, b) => a + b, 0) / values.length;
export const geometricMean = (returns: readonly number[]) =>
	returns.reduce((product, r) => product * (1 + r), 1) ** (1 / returns.length) - 1;
/** With T − 1, as the mean is estimated, too. */
export const sampleDeviation = (values: readonly number[]) =>
	Math.sqrt(
		values.reduce((sum, value) => sum + (value - mean(values)) ** 2, 0) / (values.length - 1)
	);

/** Share of a normal distribution within z standard deviations. */
const quantiles = [
	{ z: 1.28, inside: 0.8, below: 0.1 },
	{ z: 1.64, inside: 0.9, below: 0.05 },
	{ z: 1.96, inside: 0.95, below: 0.025 },
	{ z: 2.58, inside: 0.99, below: 0.005 }
] as const;

const randomReturns = (rng: Rng, count: number) =>
	Array.from({ length: count }, () => int(rng, -16, 26) / 100);
const list = (returns: readonly number[]) => [
	{
		head: ['Year', ...returns.map((_, index) => String(index + 1))],
		rows: [['Return', ...returns.map((value) => percent(value))]]
	}
];

type Kind = 'means' | 'deviation' | 'log' | 'scaling' | 'interval' | 'bayes' | 'index';

export const returnStatisticsTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'return-statistics',
	kinds: {
		means: 'Average returns',
		deviation: 'Volatility from past returns',
		log: 'Log returns',
		scaling: 'Volatility over time',
		interval: 'Normally distributed returns',
		bayes: 'Conditional probabilities',
		index: 'Indices and distributions'
	},
	difficulties: {
		easy: 'One formula',
		medium: 'Several steps',
		hard: 'Unknown values and longer series'
	},
	targetSeconds: {
		means: 75,
		deviation: 95,
		log: 55,
		scaling: 50,
		interval: 60,
		bayes: 80,
		index: 25
	},
	generators: {
		means(rng, difficulty) {
			let returns: number[];
			do returns = randomReturns(rng, { easy: 2, medium: 3, hard: 4 }[difficulty]);
			while (Math.abs(mean(returns) - geometricMean(returns)) < 0.001);
			const [arithmetic, geometric] = [mean(returns), geometricMean(returns)];
			const product = returns.reduce((value, r) => value * (1 + r), 1);
			const hint = formula(
				'Arithmetic: Σ r_{t} / T',
				'Geometric: ((1 + r_{1}) · … · (1 + r_{T}))^{1/T} − 1'
			);
			const fields = [
				rateField({
					id: 'arithmetic',
					label: 'Arithmetic mean in %',
					german: 'Arithmetisches Mittel',
					value: arithmetic,
					scale: 10,
					mistakes: [{ value: geometric, note: 'That is the geometric mean.' }]
				}),
				rateField({
					id: 'geometric',
					label: 'Geometric mean in %',
					german: 'Geometrisches Mittel',
					value: geometric,
					scale: 10,
					mistakes: [
						{ value: arithmetic, note: 'That is the arithmetic mean.' },
						{ value: product - 1, note: 'That is the return for the whole time.' }
					]
				})
			];
			const explanation = [
				`Arithmetic: ${percent(arithmetic, 3)}.`,
				`Geometric: ${returns.map((r) => short(1 + r)).join(' · ')} = ${short(product, 6)}, and the root of it minus 1 is ${percent(geometric, 3)}.`,
				'The geometric mean is what the money really grew by per year. It is never above the arithmetic one, and swings make it smaller.'
			];
			if (difficulty !== 'hard')
				return {
					question: 'What are the arithmetic and the geometric mean of these returns?',
					givenTables: list(returns),
					fields,
					hint,
					explanation
				};
			const goal = pick(rng, [0.03, 0.05, 0.06]);
			const needed = (1 + goal) ** 5 / product - 1;
			return {
				question: `What is the average growth per year so far? Which return does year 5 need for an average of ${percent(goal)} per year over all five years?`,
				givenTables: list(returns),
				fields: [
					fields[1],
					rateField({
						id: 'needed',
						label: 'Return in year 5 in %',
						german: 'Nötige Rendite',
						value: needed,
						scale: 30,
						mistakes: [
							{
								value: 5 * goal - returns.reduce((a, b) => a + b, 0),
								note: 'That is with arithmetic means.'
							}
						]
					})
				],
				hint,
				explanation: [
					explanation[1],
					`(1 + ${short(goal)})^{5} / ${short(product, 6)} − 1 = ${percent(needed, 2)}.`
				]
			};
		},

		deviation(rng, difficulty) {
			let returns: number[];
			do returns = randomReturns(rng, { easy: 3, medium: 4, hard: 5 }[difficulty]);
			while (sampleDeviation(returns) < 0.03);
			const spread = sampleDeviation(returns);
			const average = mean(returns);
			const free = 0.02;
			const sharpe = (average - free) / spread;
			return {
				question:
					`Estimate the standard deviation from these returns, without knowing the true expected value${difficulty === 'hard' ? `. How high is the Sharpe ratio at a riskless rate of ${percent(free)}` : ''}?`.replace(
						'value?',
						'value.'
					),
				givenTables: list(returns),
				fields: [
					rateField({
						id: 'mean',
						label: 'Mean in %',
						german: 'Mittelwert',
						value: average,
						scale: 10
					}),
					rateField({
						id: 'spread',
						label: 'Standard deviation in %',
						german: 'Stichprobenstandardabweichung',
						value: spread,
						scale: 15,
						mistakes: [
							{
								value: spread * Math.sqrt((returns.length - 1) / returns.length),
								note: 'Divide by T − 1, as the mean is estimated as well.'
							},
							{ value: spread ** 2, note: 'That is the variance. Take the root.' }
						]
					}),
					...(difficulty === 'hard'
						? [
								numberField({
									id: 'sharpe',
									label: 'Sharpe ratio',
									german: 'Sharpe-Ratio',
									value: sharpe,
									scale: 5
								})
							]
						: [])
				],
				hint: formula(
					's² = Σ (r_{t} − mean)² / (T − 1)',
					...(difficulty === 'hard' ? ['Sharpe ratio: (mean − r_{f}) / s'] : [])
				),
				explanation: [
					`Mean: ${percent(average, 3)}.`,
					`Squared differences add up to ${short(
						returns.reduce((sum, r) => sum + (r - average) ** 2, 0),
						6
					)}. Divided by ${returns.length - 1}, the variance is ${short(spread ** 2, 6)}, so s = ${percent(spread, 2)}.`,
					...(difficulty === 'hard'
						? [
								`Sharpe ratio: (${percent(average, 3)} − ${percent(free)}) / ${percent(spread, 2)} = ${show(sharpe)}, the premium per unit of risk.`
							]
						: [])
				]
			};
		},

		log(rng, difficulty) {
			const start = int(rng, 24, 180);
			const end = Math.round(start * (1 + pick(rng, [-1, 1]) * (int(rng, 6, 38) / 100)));
			const value = Math.log(end / start);
			const hint = formula(
				'Log return: ln(P_{1} / P_{0})',
				'Simple return: e^{log return} − 1',
				'Log returns of several periods add up'
			);
			const field = rateField({
				id: 'log',
				label: 'Log return in %',
				german: 'Stetige Rendite',
				value,
				scale: 10,
				mistakes: [
					{ value: end / start - 1, note: 'That is the simple return.' },
					{ value: -value, note: 'It is the other way round: new price by old price.' }
				]
			});
			const steps = `ln(${end} / ${start}) = ${percent(value, 2)}.`;
			if (difficulty === 'easy')
				return {
					question: `A price moves from €${start} to €${end}. What is the log return?`,
					fields: [field],
					hint,
					explanation: [steps, `The simple return is ${percent(end / start - 1, 2)}.`]
				};
			if (difficulty === 'medium') {
				const rate = int(rng, -28, 34) / 100 + 0.005;
				return {
					question: `The log return of a share was ${percent(rate)}. What is its simple return? And which log return would undo it?`,
					fields: [
						rateField({
							id: 'simple',
							label: 'Simple return in %',
							german: 'Diskrete Rendite',
							value: Math.exp(rate) - 1,
							scale: 10,
							mistakes: [{ value: Math.log(1 + rate), note: 'That is the other direction.' }]
						}),
						rateField({ id: 'undo', label: 'Log return back in %', value: -rate })
					],
					hint,
					explanation: [
						`e^{${short(rate)}} − 1 = ${percent(Math.exp(rate) - 1, 2)}.`,
						`Log returns add up, so ${percent(-rate)} brings the price back. With simple returns, this isn’t so symmetric.`
					]
				};
			}
			const parts = Array.from({ length: 3 }, () => (int(rng, -9, 12) * 10 + 5) / 1000);
			const sum = parts.reduce((a, b) => a + b, 0);
			const last = start * Math.exp(sum);
			return {
				question: `A share costs €${start}. Its log returns in the next three months are ${parts.map((part) => percent(part)).join(', ')}. What is the log return for the whole time, and what is the price afterwards?`,
				fields: [
					rateField({
						id: 'sum',
						label: 'Log return in %',
						german: 'Stetige Rendite',
						value: sum,
						scale: 10
					}),
					numberField({
						id: 'price',
						label: 'Price in €',
						german: 'Kurs',
						unit: '€',
						value: last,
						mistakes: [{ value: start * (1 + sum), note: 'Use e to the power of the log return.' }]
					})
				],
				hint,
				explanation: [
					`Log returns add up: ${percent(sum)}.`,
					`${start} · e^{${short(sum)}} = €${show(last)}.`
				]
			};
		},

		scaling(rng, difficulty) {
			const yearly = step(rng, 0.14, 0.42, 0.02);
			const units = [
				{ name: 'day', plural: 'trading days', count: 250 },
				{ name: 'week', plural: 'weeks', count: 52 },
				{ name: 'month', plural: 'months', count: 12 }
			];
			const unit = pick(rng, units);
			const single = yearly / Math.sqrt(unit.count);
			const hint = formula('σ_{T} = σ · √T');
			if (difficulty === 'easy')
				return {
					question: `A share has a volatility of ${percent(yearly)} per year. How high is it per ${unit.name}, if returns are independent and a year has ${unit.count} ${unit.plural}?`,
					fields: [
						rateField({
							id: 'spread',
							label: `Volatility per ${unit.name} in %`,
							german: 'Volatilität',
							value: single,
							scale: 5,
							mistakes: [
								{
									value: yearly / unit.count,
									note: 'Variances grow with time, standard deviations with its root.'
								}
							]
						})
					],
					hint,
					explanation: [`${percent(yearly)} / √${unit.count} = ${percent(single, 2)}.`]
				};
			const shown = Number(single.toFixed(4));
			const span = int(rng, 3, 9);
			if (difficulty === 'medium')
				return {
					question: `The volatility of a share is ${percent(shown)} per ${unit.name}. Returns are independent. How high is it over ${span} ${unit.plural}, and per year with ${unit.count} ${unit.plural}?`,
					fields: [
						rateField({
							id: 'span',
							label: `Over ${span} ${unit.plural} in %`,
							value: shown * Math.sqrt(span),
							scale: 10,
							mistakes: [{ value: shown * span, note: 'Use the root of the time.' }]
						}),
						rateField({
							id: 'year',
							label: 'Per year in %',
							german: 'Annualisierte Volatilität',
							value: shown * Math.sqrt(unit.count),
							scale: 20,
							mistakes: [{ value: shown * unit.count, note: 'Use the root of the time.' }]
						})
					],
					hint,
					explanation: [
						`${percent(shown)} · √${span} = ${percent(shown * Math.sqrt(span), 2)}.`,
						`${percent(shown)} · √${unit.count} = ${percent(shown * Math.sqrt(unit.count), 2)}.`
					]
				};
			const drift = step(rng, 0.03, 0.09, 0.01);
			const time = (yearly / drift) ** 2;
			return {
				question: `A share has an expected return of ${percent(drift)} and a volatility of ${percent(yearly)} per year. Log returns are independent. After how many years is the expected return as high as one standard deviation, and how high are both then?`,
				fields: [
					numberField({
						id: 'time',
						label: 'Years',
						german: 'Zeitraum',
						value: time,
						scale: time * 2
					}),
					rateField({
						id: 'level',
						label: 'Expected return over this time in %',
						value: drift * time,
						scale: drift * time * 200
					})
				],
				hint: formula('T · μ = √T · σ'),
				explanation: [
					`√T = ${short(yearly)} / ${short(drift)}, so T = ${show(time)} years.`,
					`${show(time)} · ${percent(drift)} = ${percent(drift * time, 2)}. The expected return grows with time, the risk only with its root. In the short run, chance dominates.`
				]
			};
		},

		interval(rng, difficulty) {
			const average = step(rng, 0.03, 0.11, 0.01);
			const spread = step(rng, 0.09, 0.27, 0.02);
			const { z, inside, below } = pick(rng, quantiles);
			const [low, high] = [average - z * spread, average + z * spread];
			const start = `Yearly returns are normally distributed with μ = ${percent(average)} and σ = ${percent(spread)}.`;
			const hint = formula(
				'μ ± z · σ',
				'80%: z = 1.28 · 90%: z = 1.64 · 95%: z = 1.96 · 99%: z = 2.58'
			);
			const lowField = rateField({
				id: 'low',
				label: 'Lower limit in %',
				german: 'Untergrenze',
				value: low,
				scale: 40
			});
			const highField = rateField({
				id: 'high',
				label: 'Upper limit in %',
				german: 'Obergrenze',
				value: high,
				scale: 40
			});
			const steps = `${percent(average)} ± ${z} · ${percent(spread)}: from ${percent(low, 2)} to ${percent(high, 2)}.`;
			if (difficulty === 'easy')
				return {
					question: `${start} In which interval around the mean do ${percent(inside)} of all returns lie (z = ${z})?`,
					fields: [lowField, highField],
					hint,
					explanation: [steps]
				};
			if (difficulty === 'medium')
				return {
					question: `${start} In which interval around the mean do ${percent(inside)} of all returns lie, and how likely is a return below it?`,
					fields: [
						lowField,
						highField,
						rateField({
							id: 'below',
							label: 'Probability below in %',
							value: below,
							decimals: 1,
							mistakes: [{ value: 1 - inside, note: 'Half of that lies above the interval.' }]
						})
					],
					hint,
					explanation: [steps, `${percent(1 - inside)} lie outside, half of them on each side.`]
				};
			const chance = pick(rng, quantiles);
			const needed = average / chance.z;
			return {
				question: `Yearly returns are normally distributed with μ = ${percent(average)}. How high may the standard deviation be at most, so that a loss has a probability of only ${percent(chance.below)}? Which return is exceeded with the same probability then?`,
				fields: [
					rateField({
						id: 'spread',
						label: 'Standard deviation in %',
						german: 'Standardabweichung',
						value: needed,
						scale: 10
					}),
					rateField({ id: 'high', label: 'Return in %', value: 2 * average, scale: 10 })
				],
				hint,
				explanation: [
					`${percent(chance.below)} lie below μ − ${chance.z} · σ. This limit has to be zero: σ = ${percent(average)} / ${chance.z} = ${percent(needed, 2)}.`,
					`The distribution is symmetric, so the same share lies above 2 · ${percent(average)}.`
				]
			};
		},

		bayes(rng, difficulty) {
			const crash = pick(rng, [0.05, 0.08, 0.15, 0.25]);
			const [hit, alarm] = [pick(rng, [0.7, 0.75, 0.85, 0.9]), pick(rng, [0.1, 0.15, 0.25, 0.35])];
			const total = crash * hit + (1 - crash) * alarm;
			const after = (crash * hit) / total;
			const miss = (crash * (1 - hit)) / (1 - total);
			const start = `A year is a crisis with a probability of ${percent(crash)}. An early warning system gives an alarm in ${percent(hit)} of all crises, but also in ${percent(alarm)} of the other years.`;
			const hint = formula(
				'P(A) = P(K) · P(A | K) + P(not K) · P(A | not K)',
				'P(K | A) = P(K) · P(A | K) / P(A)'
			);
			const totalField = rateField({
				id: 'total',
				label: 'Probability of an alarm in %',
				german: 'Totale Wahrscheinlichkeit',
				value: total,
				mistakes: [{ value: hit + alarm, note: 'Weight both with their probabilities.' }]
			});
			const afterField = rateField({
				id: 'after',
				label: 'Crisis after an alarm in %',
				german: 'Satz von Bayes',
				value: after,
				mistakes: [
					{
						value: hit,
						note: 'That is the probability of an alarm in a crisis, not the other way round.'
					},
					{ value: crash * hit, note: 'Divide by the probability of an alarm.' }
				]
			});
			const steps = [
				`P(A) = ${short(crash)} · ${short(hit)} + ${short(1 - crash)} · ${short(alarm)} = ${percent(total, 2)}.`,
				`P(K | A) = ${short(crash * hit)} / ${short(total)} = ${percent(after, 2)}.`
			];
			if (difficulty === 'easy')
				return {
					question: `${start} How likely is an alarm in any year?`,
					fields: [totalField],
					hint,
					explanation: [steps[0]]
				};
			if (difficulty === 'medium')
				return {
					question: `${start} How likely is an alarm, and how likely is a crisis if there is one?`,
					fields: [totalField, afterField],
					hint,
					explanation: [
						...steps,
						'As crises are rare, many alarms are false. Ignoring this is a common mistake (base rate neglect).'
					]
				};
			return {
				question: `${start} How likely is a crisis after an alarm, and how likely is one without an alarm?`,
				fields: [
					afterField,
					rateField({
						id: 'miss',
						label: 'Crisis without an alarm in %',
						value: miss,
						mistakes: [{ value: 1 - hit, note: 'That is the probability of no alarm in a crisis.' }]
					})
				],
				hint,
				explanation: [
					...steps,
					`Without an alarm: ${short(crash)} · ${short(1 - hit)} / ${short(1 - total)} = ${percent(miss, 2)}.`
				]
			};
		},

		...quizGenerators<'index'>({
			index: {
				easy: [
					{
						text: 'What does a performance index do that a price index doesn’t?',
						answer: 'It assumes that dividends are reinvested',
						wrong: [
							'It only contains growing companies',
							'It weights all shares equally',
							'It subtracts inflation'
						],
						why: 'So a performance index such as the usual DAX rises faster than the price index with the same shares.'
					},
					{
						text: 'What does volatility mean for a share?',
						answer: 'The standard deviation of its returns',
						wrong: [
							'Its highest loss in a year',
							'Its traded volume',
							'Its return above the market'
						],
						why: 'It measures swings in both directions.'
					},
					{
						text: 'Which means are used for returns?',
						correct: ['Arithmetic mean', 'Geometric mean'],
						wrong: ['Total mean', 'Present mean'],
						why: 'The arithmetic mean estimates the return of the next year, the geometric mean describes the growth in the past.'
					}
				],
				medium: [
					{
						text: 'A share falls by 50% and then rises by 50%. What is true?',
						correct: ['The arithmetic mean is zero', 'The geometric mean is negative'],
						wrong: ['The price is back at the start', 'Both means are the same'],
						why: '0.5 · 1.5 = 0.75: a quarter of the money is gone.'
					},
					{
						text: 'Why is the sum of squared differences divided by T − 1 in a sample?',
						answer: 'As the mean was estimated from the same data',
						wrong: [
							'As the first return is missing',
							'As returns are in percent',
							'As it leads to a lower risk'
						],
						why: 'Dividing by T would underestimate the variance on average.'
					},
					{
						text: 'What is an advantage of log returns?',
						answer: 'They can be added up over time',
						wrong: [
							'They are always positive',
							'They are exactly what an investor earns',
							'They can be added up over the shares of a portfolio'
						],
						why: 'For the returns of a portfolio in one period, simple returns are the ones that can be weighted and added.'
					}
				],
				hard: [
					{
						text: 'How do real share returns differ from a normal distribution?',
						correct: ['Extreme values are more frequent', 'Calm and turbulent phases take turns'],
						wrong: ['There are no losses above 10%', 'Most returns are far from the mean'],
						why: 'These are fat tails and volatility clusters. Models with a normal distribution underestimate crashes.'
					},
					{
						text: 'When does the rule with the root of time not hold?',
						answer: 'If returns depend on earlier returns',
						wrong: [
							'If returns are measured per week',
							'If the expected return is zero',
							'If the volatility is above 30%'
						],
						why: 'With trends, risk grows faster than with the root, with reversals, it grows more slowly.'
					},
					{
						text: 'An index is weighted by market capitalization. What happens if the price of its largest company doubles?',
						correct: [
							'Its weight rises without any trade',
							'The index rises more than with a small company'
						],
						wrong: ['Its weight stays the same', 'The other companies have to be sold'],
						why: 'That is why funds that follow such an index trade little. Some indices cap the weights.'
					}
				]
			}
		})
	}
};
