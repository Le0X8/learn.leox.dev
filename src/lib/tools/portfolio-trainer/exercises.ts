import { covariance, expected } from '#lib/finance/math.js';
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
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

export function portfolioVariance(
	weights: readonly number[],
	matrix: readonly (readonly number[])[]
) {
	return weights.reduce(
		(sum, a, i) => sum + weights.reduce((row, b, j) => row + a * b * matrix[i][j], 0),
		0
	);
}

const pairHint = formula(
	'μ_{P} = w_{A} · μ_{A} + w_{B} · μ_{B}',
	'σ_{P}² = w_{A}² · σ_{A}² + w_{B}² · σ_{B}² + 2 · w_{A} · w_{B} · ρ · σ_{A} · σ_{B}'
);
const capmHint = formula('E(R) = r_{f} + β · (μ_{M} − r_{f})', 'β = ρ · σ / σ_{M} = Cov / σ_{M}²');

type Kind =
	| 'pair'
	| 'scenarios'
	| 'minimum'
	| 'many'
	| 'capm'
	| 'beta'
	| 'mix'
	| 'diversification'
	| 'models';

export const portfolioTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'portfolio-trainer',
	kinds: {
		pair: 'Return and risk of a portfolio',
		scenarios: 'Covariance and correlation',
		minimum: 'Remove or minimize risk',
		many: 'Many securities',
		capm: 'Expected return with the CAPM',
		beta: 'Beta',
		mix: 'Reach a target return',
		diversification: 'Diversification',
		models: 'CAPM and other models'
	},
	difficulties: {
		easy: 'One formula',
		medium: 'Several steps',
		hard: 'Three securities and unknown values'
	},
	targetSeconds: {
		pair: 90,
		scenarios: 110,
		minimum: 80,
		many: 70,
		capm: 50,
		beta: 60,
		mix: 70,
		diversification: 25,
		models: 25
	},
	generators: {
		pair(rng, difficulty) {
			const w = pick(rng, [0.2, 0.3, 0.35, 0.45, 0.6, 0.7]);
			const [muA, muB, muC] = [
				step(rng, 0.03, 0.09, 0.005),
				step(rng, 0.06, 0.14, 0.005),
				step(rng, 0.02, 0.07, 0.005)
			];
			const [sA, sB, sC] = [
				step(rng, 0.09, 0.21, 0.01),
				step(rng, 0.17, 0.35, 0.02),
				step(rng, 0.06, 0.16, 0.02)
			];
			const rho = pick(rng, [-0.4, -0.2, 0.1, 0.3, 0.6]);
			if (difficulty === 'hard') {
				const weights = pick(rng, [
					[0.2, 0.3, 0.5],
					[0.4, 0.35, 0.25],
					[0.25, 0.15, 0.6],
					[0.3, 0.5, 0.2]
				]);
				const [ab, ac, bc] = [rho * sA * sB, 0, pick(rng, [-0.3, 0.2, 0.5]) * sB * sC].map(
					(value) => Number(value.toFixed(4))
				);
				const matrix = [
					[sA ** 2, ab, ac],
					[ab, sB ** 2, bc],
					[ac, bc, sC ** 2]
				];
				const variance = portfolioVariance(weights, matrix);
				const mean = expected([muA, muB, muC], weights);
				return {
					question: 'What are the expected return and the standard deviation of this portfolio?',
					givenTables: [
						{
							head: ['', 'A', 'B', 'C'],
							rows: [
								['Weight', ...weights.map((weight) => percent(weight))],
								['Expected return', percent(muA), percent(muB), percent(muC)],
								['Standard deviation', percent(sA), percent(sB), percent(sC)]
							]
						},
						{
							head: ['Pair', 'Covariance'],
							rows: [
								['A and B', short(ab)],
								['A and C', short(ac)],
								['B and C', short(bc)]
							]
						}
					],
					fields: [
						rateField({
							id: 'mean',
							label: 'Expected return in %',
							german: 'Erwartete Rendite',
							value: mean
						}),
						rateField({
							id: 'spread',
							label: 'Standard deviation in %',
							german: 'Standardabweichung',
							value: Math.sqrt(variance),
							scale: 15,
							mistakes: [
								{ value: variance, note: 'That is the variance.' },
								{ value: expected([sA, sB, sC], weights), note: 'That ignores diversification.' }
							]
						})
					],
					hint: formula(
						'μ_{P} = Σ w_{i} · μ_{i}',
						'σ_{P}² = Σ w_{i}² · σ_{i}² + 2 · Σ w_{i} · w_{j} · Cov_{ij} for every pair'
					),
					explanation: [
						`μ = ${weights.map((weight, index) => `${short(weight)} · ${percent([muA, muB, muC][index])}`).join(' + ')} = ${percent(mean, 3)}.`,
						`Three variances with squared weights, and three pairs that count twice: σ² = ${short(variance, 6)}.`,
						`σ = ${percent(Math.sqrt(variance), 2)}.`
					]
				};
			}
			const cov = rho * sA * sB;
			const variance = portfolioVariance(
				[w, 1 - w],
				[
					[sA ** 2, cov],
					[cov, sB ** 2]
				]
			);
			const mean = w * muA + (1 - w) * muB;
			const rows = [
				['Expected return', percent(muA), percent(muB)],
				['Standard deviation', percent(sA), percent(sB)]
			];
			const correlation =
				difficulty === 'easy'
					? `Their correlation is ${rho}.`
					: `The covariance of both is ${short(cov, 6)}.`;
			return {
				question: `You invest ${percent(w)} of your money in A and the rest in B. ${correlation} What are the expected return and the standard deviation of the portfolio${difficulty === 'medium' ? ', and what is the correlation' : ''}?`,
				givenTables: [{ head: ['', 'A', 'B'], rows }],
				fields: [
					rateField({
						id: 'mean',
						label: 'Expected return in %',
						german: 'Erwartete Rendite',
						value: mean,
						mistakes: [{ value: (1 - w) * muA + w * muB, note: 'You swapped the weights.' }]
					}),
					rateField({
						id: 'spread',
						label: 'Standard deviation in %',
						german: 'Standardabweichung',
						value: Math.sqrt(variance),
						scale: 15,
						mistakes: [
							{ value: w * sA + (1 - w) * sB, note: 'That is only right for a correlation of 1.' },
							{ value: variance, note: 'That is the variance. Take the root.' },
							{
								value: Math.sqrt((w * sA) ** 2 + ((1 - w) * sB) ** 2),
								note: 'The term with the covariance is missing.'
							}
						]
					}),
					...(difficulty === 'medium'
						? [
								numberField({
									id: 'rho',
									label: 'Correlation',
									german: 'Korrelation',
									value: rho,
									scale: 10
								})
							]
						: [])
				],
				hint: pairHint,
				explanation: [
					`μ = ${short(w)} · ${percent(muA)} + ${short(1 - w)} · ${percent(muB)} = ${percent(mean, 3)}.`,
					`σ² = ${short(w)}² · ${short(sA)}² + ${short(1 - w)}² · ${short(sB)}² + 2 · ${short(w)} · ${short(1 - w)} · ${short(cov, 6)} = ${short(variance, 6)}, so σ = ${percent(Math.sqrt(variance), 2)}.`,
					...(difficulty === 'medium'
						? [
								`ρ = Cov / (σ_{A} · σ_{B}) = ${short(cov, 6)} / (${short(sA)} · ${short(sB)}) = ${rho}.`
							]
						: [
								`The weighted mean of both would be ${percent(w * sA + (1 - w) * sB, 2)}. The difference is the effect of diversification.`
							])
				]
			};
		},

		scenarios(rng, difficulty) {
			const count = difficulty === 'easy' ? 2 : 3;
			const chances =
				count === 2
					? pick(rng, [
							[0.3, 0.7],
							[0.45, 0.55],
							[0.65, 0.35]
						])
					: pick(rng, [
							[0.2, 0.5, 0.3],
							[0.25, 0.45, 0.3],
							[0.35, 0.4, 0.25]
						]);
			const isOpposite = rng() < 0.5;
			const a = Array.from(
				{ length: count },
				(_, index) => (index * 9 - 6 + int(rng, -2, 3)) / 100
			);
			const b = Array.from(
				{ length: count },
				(_, index) => ((isOpposite ? count - 1 - index : index) * 7 - 3 + int(rng, -3, 3)) / 100
			);
			const [muA, muB] = [expected(a, chances), expected(b, chances)];
			const [sA, sB] = [Math.sqrt(covariance(a, a, chances)), Math.sqrt(covariance(b, b, chances))];
			const cov = covariance(a, b, chances);
			const rho = cov / sA / sB;
			const fields = [
				rateField({ id: 'a', label: 'Expected return of A in %', value: muA, scale: 10 }),
				rateField({ id: 'b', label: 'Expected return of B in %', value: muB, scale: 10 }),
				numberField({
					id: 'cov',
					label: 'Covariance, six decimals',
					german: 'Kovarianz',
					value: cov,
					decimals: 6,
					scale: sA * sB * 6,
					mistakes: [
						{
							value: expected(
								a.map((value, index) => value * b[index]),
								chances
							),
							note: 'Subtract the expected values first.'
						},
						{ value: cov * 1e4, note: 'Calculate with fractions: 5% is 0.05.' }
					]
				})
			];
			const steps = [
				`μ_{A} = ${percent(muA, 3)}, μ_{B} = ${percent(muB, 3)}.`,
				`Cov = ${chances.map((chance, index) => `${short(chance)} · (${short(a[index] - muA, 5)}) · (${short(b[index] - muB, 5)})`).join(' + ')} = ${show(cov, 6)}.`
			];
			return {
				question: `The returns of A and B depend on the economy. Calculate their covariance${difficulty === 'easy' ? '' : ' and correlation'}.`,
				givenTables: [
					{
						head: ['Probability', ...chances.map((chance) => percent(chance))],
						rows: [
							['Return of A', ...a.map((value) => percent(value))],
							['Return of B', ...b.map((value) => percent(value))]
						]
					}
				],
				fields:
					difficulty === 'easy'
						? fields
						: [
								...fields.slice(difficulty === 'hard' ? 2 : 0),
								numberField({
									id: 'rho',
									label: 'Correlation, two decimals',
									german: 'Korrelationskoeffizient',
									value: rho,
									scale: 10
								})
							],
				hint: formula(
					'Cov = Σ p_{s} · (r_{A,s} − μ_{A}) · (r_{B,s} − μ_{B})',
					'ρ = Cov / (σ_{A} · σ_{B})'
				),
				explanation: [
					...steps,
					...(difficulty === 'easy'
						? ['With only two scenarios, the correlation is always 1 or −1.']
						: [
								`σ_{A} = ${percent(sA, 3)}, σ_{B} = ${percent(sB, 3)}, so ρ = ${show(rho)}. ${rho < 0 ? 'They mostly move in opposite directions, which is good for diversification.' : 'They mostly move in the same direction.'}`
							])
				]
			};
		},

		minimum(rng, difficulty) {
			const [sA, sB] = [step(rng, 0.08, 0.2, 0.02), step(rng, 0.22, 0.38, 0.02)];
			const rho = difficulty === 'easy' ? -1 : pick(rng, [-0.5, -0.3, 0, 0.2]);
			const cov = rho * sA * sB;
			const w = (sB ** 2 - cov) / (sA ** 2 + sB ** 2 - 2 * cov);
			const [muA, muB] = [step(rng, 0.03, 0.06, 0.005), step(rng, 0.07, 0.12, 0.005)];
			const hint = formula(
				'w_{A} = (σ_{B}² − Cov) / (σ_{A}² + σ_{B}² − 2 · Cov)',
				'For ρ = −1: w_{A} = σ_{B} / (σ_{A} + σ_{B})'
			);
			const weightField = rateField({
				id: 'weight',
				label: 'Weight of A in %',
				german: 'Anteil von A',
				value: w,
				scale: 50,
				mistakes: [
					{ value: 1 - w, note: 'That is the weight of B. More money goes to the less risky one.' }
				]
			});
			const spread = Math.sqrt(
				portfolioVariance(
					[w, 1 - w],
					[
						[sA ** 2, cov],
						[cov, sB ** 2]
					]
				)
			);
			const givenTables = [
				{
					head: ['', 'A', 'B'],
					rows: [
						['Expected return', percent(muA), percent(muB)],
						['Standard deviation', percent(sA), percent(sB)]
					]
				}
			];
			const mean = w * muA + (1 - w) * muB;
			if (difficulty === 'easy')
				return {
					question:
						'The returns of A and B have a correlation of exactly −1. Which weight of A makes the portfolio free of risk, and which return does it bring then?',
					givenTables,
					fields: [
						weightField,
						rateField({ id: 'mean', label: 'Return in %', german: 'Sichere Rendite', value: mean })
					],
					hint,
					explanation: [
						`For ρ = −1, σ_{P} = |w_{A} · σ_{A} − w_{B} · σ_{B}|. It is zero for w_{A} = ${short(sB)} / (${short(sA)} + ${short(sB)}) = ${percent(w, 2)}.`,
						`Return: ${percent(mean, 2)}. On a market without arbitrage, that has to be the riskless rate.`
					]
				};
			return {
				question: `The correlation of A and B is ${rho}. Which weight of A leads to the lowest possible risk${difficulty === 'hard' ? ', and what are the standard deviation and the expected return of this portfolio' : ', and how high is the standard deviation then'}?`,
				givenTables,
				fields: [
					weightField,
					rateField({
						id: 'spread',
						label: 'Standard deviation in %',
						german: 'Standardabweichung',
						value: spread,
						scale: 15
					}),
					...(difficulty === 'hard'
						? [
								rateField({
									id: 'mean',
									label: 'Expected return in %',
									german: 'Erwartete Rendite',
									value: mean
								})
							]
						: [])
				],
				hint,
				explanation: [
					`Cov = ${rho} · ${short(sA)} · ${short(sB)} = ${short(cov, 6)}.`,
					`w_{A} = ${percent(w, 2)}, so σ_{P} = ${percent(spread, 2)} (Minimum-Varianz-Portfolio).`,
					`That is even less than the ${percent(sA)} of A alone${difficulty === 'hard' ? `, with an expected return of ${percent(mean, 2)}` : ''}.`
				]
			};
		},

		many(rng, difficulty) {
			const spread = step(rng, 0.24, 0.44, 0.04);
			const rho = pick(rng, [0.1, 0.2, 0.3, 0.4]);
			const cov = rho * spread ** 2;
			const n = pick(rng, [5, 8, 12, 15, 20, 30, 40]);
			const at = (count: number) => spread ** 2 / count + (1 - 1 / count) * cov;
			const hint = formula('σ_{P}² = 1/n · mean variance + (1 − 1/n) · mean covariance');
			const start = `All shares have a standard deviation of ${percent(spread)}, and all pairs have a covariance of ${short(cov, 6)}.`;
			const spreadField = rateField({
				id: 'spread',
				label: 'Standard deviation in %',
				german: 'Standardabweichung',
				value: Math.sqrt(at(n)),
				scale: 20,
				mistakes: [
					{ value: at(n), note: 'That is the variance. Take the root.' },
					{ value: spread / Math.sqrt(n), note: 'That would be right without a covariance.' }
				]
			});
			const step1 = `σ² = ${short(spread ** 2, 6)} / ${n} + (1 − 1/${n}) · ${short(cov, 6)} = ${short(at(n), 6)}, so σ = ${percent(Math.sqrt(at(n)), 2)}.`;
			if (difficulty === 'easy')
				return {
					question: `${start} You put the same amount into each of ${n} shares. What is the standard deviation of the portfolio?`,
					fields: [spreadField],
					hint,
					explanation: [step1]
				};
			const limitField = rateField({
				id: 'limit',
				label: 'Lowest possible in %',
				german: 'Systematisches Risiko',
				value: Math.sqrt(cov),
				scale: 20,
				mistakes: [{ value: 0, note: 'The covariance can’t be diversified away.' }]
			});
			const step2 = `With more and more shares, only the covariance is left: √${short(cov, 6)} = ${percent(Math.sqrt(cov), 2)}. That is the systematic risk.`;
			if (difficulty === 'medium')
				return {
					question: `${start} You put the same amount into each of ${n} shares. What is the standard deviation of the portfolio, and which value can’t be undercut even with infinitely many shares?`,
					fields: [spreadField, limitField],
					hint,
					explanation: [step1, step2]
				};
			const goal = Math.ceil(Math.sqrt(cov) * 100 + 1) / 100;
			const needed = Math.ceil((spread ** 2 - cov) / (goal ** 2 - cov) - 1e-9);
			return {
				question: `${start} You put the same amount into each share. Which standard deviation can’t be undercut, and how many shares does it take at least to get to ${percent(goal)} or less?`,
				fields: [
					limitField,
					numberField({
						id: 'count',
						label: 'Shares',
						german: 'Anzahl der Aktien',
						value: needed,
						exact: true,
						mistakes: [{ value: needed - 1, note: 'That isn’t quite enough. Round up.' }]
					})
				],
				hint,
				explanation: [
					step2,
					`Solve ${short(goal)}² = ${short(spread ** 2, 6)} / n + (1 − 1/n) · ${short(cov, 6)}: n = (${short(spread ** 2, 6)} − ${short(cov, 6)}) / (${short(goal ** 2, 6)} − ${short(cov, 6)}) = ${show((spread ** 2 - cov) / (goal ** 2 - cov))}, so ${needed} shares.`
				]
			};
		},

		capm(rng, difficulty) {
			const free = step(rng, 0.01, 0.036, 0.002);
			const market = step(rng, 0.066, 0.098, 0.004);
			const beta = pick(rng, [0.4, 0.6, 0.9, 1.2, 1.4, 1.6]);
			const mean = free + beta * (market - free);
			const steps = `${percent(free)} + ${beta} · (${percent(market)} − ${percent(free)}) = ${percent(mean, 3)}.`;
			const field = rateField({
				id: 'mean',
				label: 'Expected return in %',
				german: 'Erwartete Rendite',
				value: mean,
				mistakes: [
					{ value: beta * market, note: 'Only the premium is multiplied with beta.' },
					{
						value: free + beta * market,
						note: 'Subtract the riskless rate from the market return first.'
					}
				]
			});
			if (difficulty === 'easy')
				return {
					question: `The riskless rate is ${percent(free)}, the expected return of the market ${percent(market)}. Which return does the CAPM expect for a share with a beta of ${beta}?`,
					fields: [field],
					hint: capmHint,
					explanation: [steps]
				};
			if (difficulty === 'medium') {
				const forecast = Number((mean + pick(rng, [-0.014, -0.008, 0.008, 0.014])).toFixed(3));
				return {
					question: `The riskless rate is ${percent(free)}, the expected return of the market ${percent(market)}. Your analysis expects ${percent(forecast)} for a share with a beta of ${beta}. What does the CAPM expect, and is the share cheap or expensive by your analysis?`,
					fields: [
						field,
						{
							id: 'verdict',
							label: 'The share is',
							german: 'Bewertung',
							format: choice(['Cheap', 'Expensive']),
							answer: forecast > mean ? 'Cheap' : 'Expensive'
						}
					],
					hint: capmHint,
					explanation: [
						steps,
						forecast > mean
							? 'It brings more than its risk demands, so it lies above the security market line (Wertpapierlinie) and is cheap (unterbewertet).'
							: 'It brings less than its risk demands, so it lies below the security market line (Wertpapierlinie) and is expensive (überbewertet).'
					]
				};
			}
			const other = Number((beta + pick(rng, [-0.3, 0.3, 0.5])).toFixed(1));
			const second = free + other * (market - free);
			return {
				question: `By the CAPM, a share with a beta of ${beta} has an expected return of ${percent(mean)}, and one with a beta of ${other} has ${percent(second)}. What are the riskless rate and the expected return of the market?`,
				fields: [
					rateField({
						id: 'free',
						label: 'Riskless rate in %',
						german: 'Risikoloser Zins',
						value: free,
						scale: 10
					}),
					rateField({
						id: 'market',
						label: 'Market return in %',
						german: 'Marktrendite',
						value: market,
						scale: 10,
						mistakes: [
							{
								value: market - free,
								note: 'That is the market risk premium. Add the riskless rate.'
							}
						]
					})
				],
				hint: capmHint,
				explanation: [
					`Premium: (${percent(mean)} − ${percent(second)}) / (${beta} − ${other}) = ${percent(market - free)}.`,
					`Riskless rate: ${percent(mean)} − ${beta} · ${percent(market - free)} = ${percent(free)}. Market: ${percent(free)} + ${percent(market - free)} = ${percent(market)}.`
				]
			};
		},

		beta(rng, difficulty) {
			const [spread, market] = [step(rng, 0.18, 0.42, 0.02), step(rng, 0.12, 0.22, 0.02)];
			const rho = pick(rng, [0.3, 0.4, 0.5, 0.7, 0.8]);
			const beta = (rho * spread) / market;
			const field = numberField({
				id: 'beta',
				label: 'Beta',
				german: 'Betafaktor',
				value: beta,
				mistakes: [
					{ value: spread / market, note: 'The correlation is missing.' },
					{
						value: (rho * market) / spread,
						note: 'Divide by the standard deviation of the market.'
					}
				]
			});
			const steps = `β = ${rho} · ${short(spread)} / ${short(market)} = ${show(beta)}.`;
			if (difficulty === 'easy')
				return {
					question: `A share has a standard deviation of ${percent(spread)}, the market ${percent(market)}. Their correlation is ${rho}. What is the beta of the share?`,
					fields: [field],
					hint: capmHint,
					explanation: [steps]
				};
			if (difficulty === 'medium') {
				const weights = pick(rng, [
					[0.3, 0.5, 0.2],
					[0.4, 0.4, 0.2],
					[0.25, 0.35, 0.4]
				]);
				const betas = [step(rng, 0.5, 0.9, 0.1), step(rng, 1.1, 1.7, 0.1)];
				const total = weights[0] * betas[0] + weights[1] * betas[1];
				return {
					question: `A portfolio consists of ${percent(weights[0])} of a share with a beta of ${betas[0]}, ${percent(weights[1])} of one with a beta of ${betas[1]}, and ${percent(weights[2])} of riskless bonds. What is its beta, and by how many percentage points does it move, on average, if the market falls by 5?`,
					fields: [
						numberField({
							id: 'beta',
							label: 'Beta of the portfolio',
							german: 'Portfoliobeta',
							value: total,
							decimals: 3,
							mistakes: [
								{
									value: total / (weights[0] + weights[1]),
									note: 'The riskless bonds have a beta of 0, but belong to the portfolio.'
								}
							]
						}),
						numberField({ id: 'move', label: 'Change in percentage points', value: -5 * total })
					],
					hint: formula('β_{P} = Σ w_{i} · β_{i}', 'Riskless: β = 0, market: β = 1'),
					explanation: [
						`β = ${short(weights[0])} · ${betas[0]} + ${short(weights[1])} · ${betas[1]} + ${short(weights[2])} · 0 = ${show(total, 3)}.`,
						`−5 · ${show(total, 3)} = ${show(-5 * total)}.`
					]
				};
			}
			const systematic = beta * market;
			const own = Math.sqrt(spread ** 2 - systematic ** 2);
			return {
				question: `A share has a standard deviation of ${percent(spread)}, the market ${percent(market)}. Their correlation is ${rho}. Split the risk of the share: what is its beta, and what are the standard deviations of the systematic and of the unsystematic part?`,
				fields: [
					field,
					rateField({
						id: 'systematic',
						label: 'Systematic in %',
						german: 'Systematisches Risiko',
						value: systematic,
						scale: 15
					}),
					rateField({
						id: 'own',
						label: 'Unsystematic in %',
						german: 'Unsystematisches Risiko',
						value: own,
						scale: 15,
						mistakes: [
							{ value: spread - systematic, note: 'Variances add up, not standard deviations.' }
						]
					})
				],
				hint: formula('σ² = β² · σ_{M}² + σ_{ε}²'),
				explanation: [
					steps,
					`Systematic: β · σ_{M} = ${percent(systematic, 2)}.`,
					`Unsystematic: √(${short(spread)}² − ${short(systematic, 4)}²) = ${percent(own, 2)}. The market pays nothing for this part, as it can be diversified away.`
				]
			};
		},

		mix(rng, difficulty) {
			const money = int(rng, 6, 58) * 1000;
			const free = step(rng, 0.01, 0.03, 0.005);
			const market = step(rng, 0.065, 0.095, 0.005);
			const spread = step(rng, 0.14, 0.24, 0.02);
			const isHard = difficulty === 'hard';
			const goal = Number(
				(isHard
					? market + pick(rng, [0.01, 0.015, 0.02])
					: free + (market - free) * pick(rng, [0.3, 0.4, 0.7, 0.8])
				).toFixed(4)
			);
			const w = (goal - free) / (market - free);
			const hint = formula('w_{M} = (goal − r_{f}) / (μ_{M} − r_{f})', 'σ_{P} = w_{M} · σ_{M}');
			const weightField = rateField({
				id: 'weight',
				label: 'Weight of the fund in %',
				german: 'Anteil des Marktportfolios',
				value: w,
				scale: 50,
				mistakes: [
					{ value: goal / market, note: 'The rest of the money earns the riskless rate.' },
					{ value: 1 - w, note: 'That is the riskless part.' }
				]
			});
			const steps = [
				`w_{M} = (${percent(goal)} − ${percent(free)}) / (${percent(market)} − ${percent(free)}) = ${percent(w, 2)}.`
			];
			if (difficulty === 'easy')
				return {
					question: `A fund with the whole market has an expected return of ${percent(market)}, and a savings account pays ${percent(free)} without risk. Which part of your money goes into the fund if you want ${percent(goal)}?`,
					fields: [weightField],
					hint,
					explanation: steps
				};
			return {
				question: `A fund with the whole market has an expected return of ${percent(market)} and a standard deviation of ${percent(spread)}. You can save and borrow at ${percent(free)}. You own ${euro(money)} and want an expected return of ${percent(goal)}. Which part goes into the fund, ${isHard ? 'how much do you have to borrow' : 'how much is saved'}, and what is your standard deviation?`,
				fields: [
					weightField,
					euroField({
						id: 'rest',
						label: isHard ? 'Loan in €' : 'Savings in €',
						german: isHard ? 'Kredit' : 'Risikolose Anlage',
						value: Math.abs(1 - w) * money,
						scale: money,
						mistakes: [{ value: w * money, note: 'That is the amount in the fund.' }]
					}),
					rateField({
						id: 'spread',
						label: 'Standard deviation in %',
						german: 'Standardabweichung',
						value: w * spread,
						scale: 15,
						mistakes: [{ value: spread, note: 'That is only the fund.' }]
					})
				],
				hint,
				explanation: [
					...steps,
					isHard
						? `More than 100% means a loan: ${percent(w - 1, 2)} of ${short(money)} are ${euro((w - 1) * money)}.`
						: `The rest is saved: ${euro((1 - w) * money)}.`,
					`σ_{P} = ${short(w)} · ${percent(spread)} = ${percent(w * spread, 2)}. All such mixes lie on the capital market line (Kapitalmarktlinie).`
				]
			};
		},

		...quizGenerators<'diversification' | 'models'>({
			diversification: {
				easy: [
					...classify(
						'Which risk is it?',
						['Systematic', 'Unsystematic'],
						[
							{
								text: 'The central bank raises its rates.',
								answer: 'Systematic',
								why: 'It affects all companies, so it can’t be diversified away.'
							},
							{
								text: 'The head of a company resigns after a scandal.',
								answer: 'Unsystematic',
								why: 'It only affects one company.'
							},
							{
								text: 'A worldwide recession begins.',
								answer: 'Systematic',
								why: 'Nearly all shares fall together.'
							},
							{
								text: 'A warehouse of a company floods.',
								answer: 'Unsystematic',
								why: 'Good and bad news of single companies cancel each other out in a large portfolio.'
							}
						]
					),
					{
						text: 'Which are other names for unsystematic risk?',
						correct: ['Idiosyncratic risk', 'Diversifiable risk', 'Company-specific risk'],
						wrong: ['Market risk', 'Beta risk'],
						why: 'Marktrisiko is the systematic part, which is measured by beta.'
					}
				],
				medium: [
					{
						text: 'For which correlation does a mix of two shares not lower the risk below the weighted mean?',
						answer: '1',
						wrong: ['0', '−1', '0.5'],
						why: 'Only with a perfect positive correlation, the standard deviations simply add up. Any other value brings an advantage.'
					},
					{
						text: 'You add one more share to a portfolio with equal weights and 50 shares. What matters most for its risk?',
						answer: 'The covariances with the others',
						wrong: [
							'The variance of the new share',
							'The price of the new share',
							'The dividend of the new share'
						],
						why: 'There are 51 variances, but 2,550 covariances in the sum.'
					},
					{
						text: 'What is true for naive diversification (1/n)?',
						correct: ['It needs no estimates', 'It lowers the unsystematic risk'],
						wrong: ['It always leads to the lowest risk', 'It removes the systematic risk'],
						why: 'The best weights would need reliable estimates of all covariances, so 1/n is surprisingly good in practice.'
					}
				],
				hard: [
					{
						text: 'What are portfolios on the efficient frontier (Effizienzkurve)?',
						correct: [
							'Those with the highest return for their risk',
							'Those with the lowest risk for their return'
						],
						wrong: [
							'Those with a return above the market',
							'Those without unsystematic risk in each share'
						],
						why: 'All others are dominated: there is a better one with the same risk.'
					},
					{
						text: 'There is a riskless asset. Which risky portfolio do all investors hold in the theory of Tobin?',
						answer: 'The same one, whatever their risk aversion',
						wrong: [
							'Risk-averse ones hold only bonds',
							'Each one another point on the efficient frontier',
							'The one with the lowest risk'
						],
						why: 'The risk aversion only decides how much goes into it. This separation is the Tobin-Separation.'
					},
					{
						text: 'A and B have a correlation of 0. What about a portfolio of both?',
						answer: 'It can have less risk than each of them alone',
						wrong: [
							'It has no risk',
							'It has the average risk of both',
							'It has more risk than the riskier one'
						],
						why: 'Independent swings partly cancel each other out. The variance is the sum of the weighted variances only.'
					}
				]
			},
			models: {
				easy: [
					{
						text: 'Which beta do the market portfolio and a riskless asset have?',
						answer: '1 and 0',
						wrong: ['0 and 1', '1 and 1', '1 and −1'],
						why: 'The market moves exactly like itself, and a riskless asset doesn’t move at all.'
					},
					{
						text: 'A share has a beta of 1.5. What does that mean?',
						correct: [
							'It moves more strongly than the market on average',
							'Its expected return is above the one of the market, by the CAPM'
						],
						wrong: [
							'It always rises by 50% more than the market',
							'Its standard deviation is 1.5 times as high as the market’s'
						],
						why: 'Beta only describes the part that moves with the market. The share’s own swings come on top.'
					},
					{
						text: 'For which risk does the market pay a premium, by the CAPM?',
						answer: 'Only for systematic risk',
						wrong: ['Only for unsystematic risk', 'For any risk', 'For none'],
						why: 'Everything else can be avoided for free by diversification.'
					}
				],
				medium: [
					{
						text: 'Which factors does the model of Fama and French use?',
						correct: ['Market', 'Size of the company', 'Book value to market value'],
						wrong: ['Dividend yield', 'Age of the company'],
						why: 'MKT, SMB (small minus big) and HML (high minus low).'
					},
					{
						text: 'Which factor does Carhart add to the model of Fama and French?',
						answer: 'Momentum',
						wrong: ['Liquidity', 'Inflation', 'Currency'],
						why: 'MOM: shares that did well in the last months often continue for a while.'
					},
					{
						text: 'What does alpha stand for in a regression of a fund on the market?',
						answer: 'The return that the market doesn’t explain',
						wrong: ['The return of the market', 'The fee of the fund', 'The share of risky assets'],
						why: 'By the CAPM, it should be zero. A positive alpha would show skill or luck.'
					}
				],
				hard: [
					{
						text: 'How does the market model differ from the CAPM?',
						correct: [
							'It is a statistical model of past returns',
							'It has no equilibrium behind it'
						],
						wrong: ['It has no beta', 'It doesn’t need a market index'],
						why: 'The Marktmodell r = α + β · r_{M} + ε only describes. The CAPM explains why expected returns have to be like that.'
					},
					{
						text: 'What do SMB and HML measure?',
						answer: 'Return differences between two groups of shares',
						wrong: [
							'Risk differences between two years',
							'Differences between shares and bonds',
							'Differences between forecast and result'
						],
						why: 'Small minus big companies, and high minus low ratio of book value to market value. They are portfolios that buy one group and sell the other.'
					},
					{
						text: 'Which assumptions does the CAPM make?',
						correct: [
							'All investors have the same expectations',
							'All can borrow at the riskless rate',
							'There are no taxes and transaction costs'
						],
						wrong: ['All investors have the same wealth', 'All investors are risk-neutral'],
						why: 'So everybody holds the same risky portfolio, which must be the market.'
					}
				]
			}
		})
	}
};
