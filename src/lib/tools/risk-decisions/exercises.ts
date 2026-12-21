import { expected } from '#lib/finance/math.js';
import {
	euro,
	euroField,
	numberField,
	percent,
	rateField,
	short,
	show
} from '#lib/finance/numbers.js';
import { formula, type FinanceVisual } from '#lib/finance/visual.js';
import { int, pick, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

export const variance = (values: readonly number[], chances: readonly number[]) => {
	const mean = expected(values, chances);
	return expected(
		values.map((value) => (value - mean) ** 2),
		chances
	);
};

const attitudes = ['Risk-averse', 'Risk-neutral', 'Risk-seeking'] as const;

const utilities = {
	root: {
		text: 'u(x) = √x',
		u: Math.sqrt,
		inverse: (value: number) => value ** 2,
		back: 'square it'
	},
	log: { text: 'u(x) = ln(x)', u: Math.log, inverse: Math.exp, back: 'take e to the power of it' }
} as const;

function randomChances(rng: Rng, count: number): number[] {
	if (count === 2) {
		const first = pick(rng, [0.2, 0.25, 0.3, 0.35, 0.45, 0.7, 0.75]);
		return [first, Number((1 - first).toFixed(2))];
	}
	return pick(rng, [
		[0.2, 0.5, 0.3],
		[0.25, 0.45, 0.3],
		[0.15, 0.6, 0.25],
		[0.3, 0.3, 0.4]
	]);
}

type Kind =
	| 'moments'
	| 'mean-variance'
	| 'expected-utility'
	| 'certainty'
	| 'insurance'
	| 'bayes'
	| 'attitude'
	| 'terms';

export const riskDecisionsTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'risk-decisions',
	kinds: {
		moments: 'Expected value and standard deviation',
		'mean-variance': 'μ-σ rule',
		'expected-utility': 'Expected utility',
		certainty: 'Certainty equivalent and risk premium',
		insurance: 'Insurance',
		bayes: 'Bayes rule and preferences',
		attitude: 'Attitude to risk',
		terms: 'Terms and relations'
	},
	difficulties: {
		easy: 'Two outcomes',
		medium: 'More outcomes or alternatives',
		hard: 'Unknown values and limits'
	},
	targetSeconds: {
		moments: 70,
		'mean-variance': 60,
		'expected-utility': 80,
		certainty: 80,
		insurance: 80,
		bayes: 45,
		attitude: 30,
		terms: 25
	},
	generators: {
		moments(rng, difficulty) {
			const count = difficulty === 'easy' ? 2 : 3;
			const chances = randomChances(rng, count);
			const isRate = difficulty === 'hard';
			const price = int(rng, 6, 48) * 5;
			const values = Array.from({ length: count }, (_, index) =>
				isRate
					? Math.round(price * (0.8 + index * 0.22 + int(rng, 0, 14) / 100))
					: (index * 6 - 5 + int(rng, 0, 5)) * 10
			);
			const outcomes = isRate ? values.map((value) => value / price - 1) : values;
			const mean = expected(outcomes, chances);
			const spread = Math.sqrt(variance(outcomes, chances));
			const hint = formula('μ = Σ p_{s} · x_{s}', 'σ² = Σ p_{s} · (x_{s} − μ)²');
			const steps = [
				`μ = ${outcomes.map((value, index) => `${short(chances[index])} · ${isRate ? percent(value, 3) : `(${short(value)})`}`).join(' + ')} = ${isRate ? percent(mean, 3) : euro(mean)}.`,
				`σ² = ${short(variance(outcomes, chances), isRate ? 6 : 2)}, so σ = ${isRate ? percent(spread, 3) : euro(spread)}.`
			];
			const varianceMistake = {
				value: variance(outcomes, chances),
				note: 'That is the variance. Take the root.'
			};
			return {
				question: isRate
					? `A share costs ${euro(price)} today. What are the expected value and the standard deviation of its return?`
					: 'What are the expected value and the standard deviation of this gain?',
				givenTables: [
					{
						head: ['Probability', ...chances.map((chance) => percent(chance))],
						rows: [
							[
								isRate ? 'Price in a year in €' : 'Gain in €',
								...values.map((value) => short(value))
							]
						]
					}
				],
				fields: isRate
					? [
							rateField({
								id: 'mean',
								label: 'Expected return in %',
								german: 'Erwartete Rendite',
								value: mean,
								scale: 10
							}),
							rateField({
								id: 'spread',
								label: 'Standard deviation in %',
								german: 'Standardabweichung',
								value: spread,
								scale: 15,
								mistakes: [varianceMistake]
							})
						]
					: [
							euroField({
								id: 'mean',
								label: 'Expected value in €',
								german: 'Erwartungswert',
								value: mean,
								scale: 50,
								mistakes: [
									{
										value: values.reduce((a, b) => a + b) / count,
										note: 'Weight the outcomes with their probabilities.'
									}
								]
							}),
							euroField({
								id: 'spread',
								label: 'Standard deviation in €',
								german: 'Standardabweichung',
								value: spread,
								mistakes: [varianceMistake]
							})
						],
				hint,
				explanation: isRate
					? [`Returns: ${outcomes.map((value) => percent(value, 3)).join(', ')}.`, ...steps]
					: steps
			};
		},

		'mean-variance'(rng, difficulty) {
			const a = pick(rng, [0.15, 0.25, 0.4, 0.6, 0.8]);
			const sign = difficulty === 'easy' ? -1 : pick(rng, [-1, -1, 1]);
			const [first, second] = [0, 1].map(() => ({
				mean: int(rng, 40, 120) / 10,
				spread: int(rng, 30, 180) / 10
			}));
			const value = (item: { mean: number; spread: number }) => item.mean + sign * a * item.spread;
			const same = Math.abs(value(first) - value(second)) < 0.005;
			if (same) second.mean = Number((second.mean + 0.4).toFixed(1));
			const rule = `Φ = μ ${sign < 0 ? '−' : '+'} ${a} · σ`;
			const table = {
				head: ['', 'A', 'B'],
				rows: [
					['μ in %', short(first.mean), short(second.mean)],
					['σ in %', short(first.spread), short(second.spread)]
				]
			};
			const better = value(first) > value(second) ? 'A' : 'B';
			const attitude = sign < 0 ? 'Risk-averse' : 'Risk-seeking';
			const steps = `A: ${short(first.mean)} ${sign < 0 ? '−' : '+'} ${a} · ${short(first.spread)} = ${show(value(first))}. B: ${short(second.mean)} ${sign < 0 ? '−' : '+'} ${a} · ${short(second.spread)} = ${show(value(second))}.`;
			if (difficulty === 'hard') {
				const sure = Number(Math.min(first.mean, value(first)).toFixed(2));
				const limit = (first.mean - second.mean) / (first.spread - second.spread);
				if (first.spread !== second.spread && limit > 0.02 && sign < 0)
					return {
						question:
							'An investor uses the rule Φ = μ − a · σ. For which a are A and B equally good, and which one do they choose if a is larger?',
						givenTables: [table],
						fields: [
							numberField({
								id: 'limit',
								label: 'Critical a, three decimals',
								german: 'Kritische Risikoaversion',
								value: limit,
								decimals: 3,
								mistakes: [{ value: 1 / limit, note: 'It is the other way round.' }]
							}),
							{
								id: 'better',
								label: 'Choice if a is larger',
								format: choice(['A', 'B']),
								answer: first.spread < second.spread ? 'A' : 'B'
							}
						],
						hint: formula('μ_{A} − a · σ_{A} = μ_{B} − a · σ_{B}'),
						explanation: [
							`a = (${short(first.mean)} − ${short(second.mean)}) / (${short(first.spread)} − ${short(second.spread)}) = ${show(limit, 3)}.`,
							'A larger a means more risk aversion, which favors the smaller standard deviation.'
						]
					};
				return {
					question: `An investor uses the rule ${rule}. Which return without risk is as good as A for them?`,
					givenTables: [table],
					fields: [
						numberField({
							id: 'sure',
							label: 'Return in %',
							german: 'Sicherheitsäquivalent',
							value: value(first),
							scale: 10,
							mistakes: [{ value: first.mean, note: 'That ignores the risk.' }]
						})
					],
					hint: formula('Without risk: σ = 0, so Φ = μ'),
					explanation: [
						`Φ(A) = ${show(value(first))}. Without risk, Φ is the return itself, so ${show(value(first))}% are as good.${sure < first.mean ? ' They give up some return for safety.' : ''}`
					]
				};
			}
			return {
				question: `An investor uses the rule ${rule}, with both values in percent. How does the investor value A and B, and which one is chosen?${difficulty === 'medium' ? ' What is their attitude to risk?' : ''}`,
				givenTables: [table],
				fields: [
					numberField({
						id: 'a',
						label: 'Φ of A',
						german: 'Präferenzwert',
						value: value(first),
						scale: 10
					}),
					numberField({
						id: 'b',
						label: 'Φ of B',
						german: 'Präferenzwert',
						value: value(second),
						scale: 10
					}),
					{ id: 'better', label: 'Choice', format: choice(['A', 'B']), answer: better },
					...(difficulty === 'medium'
						? [
								{
									id: 'attitude',
									label: 'Attitude',
									german: 'Risikoeinstellung',
									format: choice(attitudes),
									answer: attitude
								}
							]
						: [])
				],
				hint: formula(rule),
				explanation: [
					steps,
					sign < 0
						? 'Risk lowers the value, so the investor is risk-averse (risikoavers).'
						: 'Risk raises the value, so the investor is risk-seeking (risikofreudig).'
				]
			};
		},

		'expected-utility'(rng, difficulty) {
			const { text, u } = utilities[pick(rng, ['root', 'log'] as const)];
			const lottery = () => {
				const chances = randomChances(rng, difficulty === 'easy' ? 2 : pick(rng, [2, 3]));
				return {
					chances,
					values: chances.map((_, index) => int(rng, 2 + index * 14, 14 + index * 26) * 10)
				};
			};
			const [a, b] = [lottery(), lottery()];
			const utility = ({ chances, values }: ReturnType<typeof lottery>) =>
				expected(values.map(u), chances);
			const [first, second] = [utility(a), utility(b)];
			const describe = ({ chances, values }: ReturnType<typeof lottery>) =>
				values.map((value, index) => `${euro(value)} with ${percent(chances[index])}`).join(', ');
			const calculate = ({ chances, values }: ReturnType<typeof lottery>) =>
				values.map((value, index) => `${short(chances[index])} · ${show(u(value), 4)}`).join(' + ');
			const hint = formula('E[u(X)] = Σ p_{s} · u(x_{s})', text);
			const wrong = (item: ReturnType<typeof lottery>) => [
				{
					value: u(expected(item.values, item.chances)),
					note: 'That is the utility of the expected value. Take the utility of each outcome first.'
				}
			];
			if (difficulty === 'easy')
				return {
					question: `Your final wealth is ${describe(a)}. Your utility function is ${text}. What is your expected utility?`,
					fields: [
						numberField({
							id: 'utility',
							label: 'Expected utility, three decimals',
							german: 'Erwartungsnutzen',
							value: first,
							decimals: 3,
							mistakes: wrong(a)
						})
					],
					hint,
					explanation: [`${calculate(a)} = ${show(first, 3)}.`]
				};
			if (difficulty === 'medium')
				return {
					question: `Your final wealth is either ${describe(a)} (A), or ${describe(b)} (B). Your utility function is ${text}. Which one do you choose?`,
					fields: [
						numberField({
							id: 'a',
							label: 'Expected utility of A, three decimals',
							german: 'Erwartungsnutzen',
							value: first,
							decimals: 3,
							mistakes: wrong(a)
						}),
						numberField({
							id: 'b',
							label: 'Expected utility of B, three decimals',
							german: 'Erwartungsnutzen',
							value: second,
							decimals: 3,
							mistakes: wrong(b)
						}),
						{
							id: 'better',
							label: 'Choice',
							format: choice(['A', 'B']),
							answer: first > second ? 'A' : 'B'
						}
					],
					hint,
					explanation: [
						`A: ${calculate(a)} = ${show(first, 3)}.`,
						`B: ${calculate(b)} = ${show(second, 3)}.`,
						`The expected values are ${euro(expected(a.values, a.chances))} and ${euro(expected(b.values, b.chances))}, but the utility decides.`
					]
				};
			// Which probability makes a sure amount as good as the lottery?
			const [low, high] = [int(rng, 3, 12) * 10, int(rng, 30, 80) * 10];
			const sure = Math.round((low + (high - low) * (int(rng, 30, 60) / 100)) / 10) * 10;
			const chance = (u(sure) - u(low)) / (u(high) - u(low));
			return {
				question: `Your utility function is ${text}. You can have ${euro(sure)} for sure, or a lottery that leaves you with ${euro(high)} or only ${euro(low)}. How likely does ${euro(high)} have to be at least, so that you play?`,
				fields: [
					rateField({
						id: 'chance',
						label: 'Probability in %',
						german: 'Indifferenzwahrscheinlichkeit',
						value: chance,
						scale: 50,
						mistakes: [
							{
								value: (sure - low) / (high - low),
								note: 'That would be enough for somebody risk-neutral.'
							}
						]
					})
				],
				hint: formula('p · u(high) + (1 − p) · u(low) = u(sure)'),
				explanation: [
					`p = (${show(u(sure), 4)} − ${show(u(low), 4)}) / (${show(u(high), 4)} − ${show(u(low), 4)}) = ${percent(chance, 2)}.`,
					`Somebody risk-neutral would already play from ${percent((sure - low) / (high - low), 2)} on.`
				]
			};
		},

		certainty(rng, difficulty) {
			const { text, u, inverse, back } = utilities[pick(rng, ['root', 'log'] as const)];
			const chances = randomChances(rng, difficulty === 'medium' ? 3 : 2);
			const values = chances.map((_, index) => int(rng, 3 + index * 16, 15 + index * 28) * 10);
			const utility = expected(values.map(u), chances);
			const equivalent = inverse(utility);
			const mean = expected(values, chances);
			const lottery = values
				.map((value, index) => `${euro(value)} with ${percent(chances[index])}`)
				.join(', ');
			const hint = formula(
				'u(certainty equivalent) = E[u(X)]',
				'Risk premium: E[X] − certainty equivalent'
			);
			const equivalentField = euroField({
				id: 'equivalent',
				label: 'Certainty equivalent in €',
				german: 'Sicherheitsäquivalent',
				value: equivalent,
				scale: equivalent * 2,
				mistakes: [
					{ value: utility, note: 'That is the utility. Which amount has this utility?' },
					{ value: mean, note: 'That is the expected value.' }
				]
			});
			const steps = [
				`E[u(X)] = ${values.map((value, index) => `${short(chances[index])} · ${show(u(value), 4)}`).join(' + ')} = ${show(utility, 4)}.`,
				`To get back to euros, ${back}: ${euro(equivalent)}.`
			];
			if (difficulty === 'easy')
				return {
					question: `A lottery pays ${lottery}. Your utility function is ${text}. Which sure amount is as good for you?`,
					fields: [equivalentField],
					hint,
					explanation: steps
				};
			const premiumField = euroField({
				id: 'premium',
				label: 'Risk premium in €',
				german: 'Risikoprämie',
				value: mean - equivalent,
				scale: equivalent * 2,
				mistakes: [{ value: equivalent - mean, note: 'It is the other way round.' }]
			});
			const premiumStep = `E[X] = ${euro(mean)}, so the risk premium is ${euro(mean - equivalent)}. It is positive, as the function is concave (konkav).`;
			if (difficulty === 'medium')
				return {
					question: `A lottery pays ${lottery}. Your utility function is ${text}. What are its certainty equivalent and the risk premium?`,
					fields: [equivalentField, premiumField],
					hint,
					explanation: [...steps, premiumStep]
				};
			const offer = Math.round((equivalent + (mean - equivalent) * pick(rng, [-0.6, 0.4])) / 5) * 5;
			return {
				question: `A lottery pays ${lottery}. You own a ticket, and somebody offers you ${euro(offer)} for it. Your utility function is ${text}. What are the certainty equivalent and the risk premium, and do you sell?`,
				fields: [
					equivalentField,
					premiumField,
					{
						id: 'sell',
						label: 'Sell',
						format: choice(['Yes', 'No']),
						answer: offer > equivalent ? 'Yes' : 'No'
					}
				],
				hint,
				explanation: [
					...steps,
					premiumStep,
					offer > equivalent
						? `You sell: ${euro(offer)} are more than the ticket is worth to you${offer < mean ? ', although less than the expected value' : ''}.`
						: `You keep it: ${euro(offer)} are less than the ticket is worth to you.`
				]
			};
		},

		insurance(rng, difficulty) {
			const wealth = int(rng, 6, 24) * 10_000;
			const damage = Math.round((wealth * int(rng, 35, 80)) / 1000 / 100) * 1000 * 10;
			const loss = Math.min(damage, wealth - 5000);
			const chance = pick(rng, [0.02, 0.04, 0.05, 0.08, 0.12]);
			const { text, u, inverse, back } =
				utilities[difficulty === 'easy' ? 'root' : pick(rng, ['root', 'log'] as const)];
			const utility = (1 - chance) * u(wealth) + chance * u(wealth - loss);
			const equivalent = inverse(utility);
			const most = wealth - equivalent;
			const fair = chance * loss;
			const start = `You own ${euro(wealth)}. With a probability of ${percent(chance)}, a storm causes a damage of ${euro(loss)} this year.`;
			const hint = formula(
				'Fair premium: p · damage',
				'Highest premium: wealth − certainty equivalent without insurance'
			);
			const fairField = euroField({
				id: 'fair',
				label: 'Fair premium in €',
				german: 'Faire Prämie',
				value: fair
			});
			if (difficulty === 'easy') {
				const premium = Math.round((fair * pick(rng, [1.05, 1.1, 1.9, 2.2])) / 10) * 10;
				return {
					question: `${start} A full insurance costs ${euro(premium)}. Your utility function is ${text}. What are your expected utilities without and with it, and do you take it?`,
					fields: [
						numberField({
							id: 'without',
							label: 'Without insurance',
							german: 'Erwartungsnutzen ohne Versicherung',
							value: utility,
							decimals: 3,
							scale: utility / 40
						}),
						numberField({
							id: 'with',
							label: 'With insurance',
							german: 'Nutzen mit Versicherung',
							value: u(wealth - premium),
							decimals: 3,
							scale: utility / 40,
							mistakes: [{ value: u(wealth), note: 'You have to pay the premium.' }]
						}),
						{
							id: 'take',
							label: 'Take it',
							format: choice(['Yes', 'No']),
							answer: u(wealth - premium) > utility ? 'Yes' : 'No'
						}
					],
					hint: formula('Without: (1 − p) · u(W) + p · u(W − damage)', 'With: u(W − premium)'),
					explanation: [
						`Without: ${short(1 - chance)} · ${show(u(wealth), 3)} + ${short(chance)} · ${show(u(wealth - loss), 3)} = ${show(utility, 3)}.`,
						`With: √${short(wealth - premium)} = ${show(u(wealth - premium), 3)}, whatever happens.`,
						`The premium is above the expected damage of ${euro(fair)}${u(wealth - premium) > utility ? ', but the safety is worth it to you' : ', and that is too much even for you'}.`
					]
				};
			}
			const mostField = euroField({
				id: 'most',
				label: 'Highest premium in €',
				german: 'Maximale Prämienzahlungsbereitschaft',
				value: most,
				scale: wealth / 4,
				mistakes: [
					{ value: fair, note: 'You are risk-averse, so you would pay more.' },
					{ value: equivalent, note: 'That is what the uncertain wealth is worth to you.' }
				]
			});
			const steps = [
				`Expected damage: ${short(chance)} · ${short(loss)} = ${euro(fair)}.`,
				`Expected utility without insurance: ${show(utility, 5)}. To get back to euros, ${back}: ${euro(equivalent)}.`,
				`So you would pay up to ${short(wealth)} − ${show(equivalent)} = ${euro(most)}.`
			];
			if (difficulty === 'medium')
				return {
					question: `${start} Your utility function is ${text}. What is the fair premium of a full insurance, and how much would you pay at most?`,
					fields: [fairField, mostField],
					hint,
					explanation: steps
				};
			const costs = Math.round((most - fair) * 0.4);
			return {
				question: `${start} Your utility function is ${text}. The insurance company is risk-neutral and has costs of ${euro(costs)} per contract. What is the lowest premium it accepts, what is the highest one you would pay, and how large is the gain that both can share?`,
				fields: [
					euroField({
						id: 'lowest',
						label: 'Lowest premium in €',
						german: 'Mindestprämie',
						value: fair + costs,
						mistakes: [{ value: fair, note: 'Add the costs.' }]
					}),
					mostField,
					euroField({
						id: 'gain',
						label: 'Gain to share in €',
						german: 'Einigungsbereich',
						value: most - fair - costs,
						scale: wealth / 4
					})
				],
				hint,
				explanation: [
					...steps,
					`The company needs ${short(fair)} + ${short(costs)} = ${euro(fair + costs)}. ${euro(most - fair - costs)} are left between both limits.`
				]
			};
		},

		bayes(rng, difficulty) {
			const names = ['A', 'B', 'C'];
			const chances = randomChances(rng, difficulty === 'easy' ? 2 : 3);
			const values = names.map(() => chances.map(() => int(rng, -6, 24) * 50));
			const means = values.map((row) => expected(row, chances));
			const best = Math.max(...means);
			if (means.filter((mean) => Math.abs(mean - best) < 0.01).length > 1) {
				values[0][0] += 350;
				means[0] = expected(values[0], chances);
			}
			const top = names[means.indexOf(Math.max(...means))];
			const worst = Math.max(...values.map((row) => Math.min(...row)));
			const careful = values.map((row) => Math.min(...row));
			const isUnique = careful.filter((value) => value === worst).length === 1;
			const showAll = difficulty !== 'easy';
			return {
				question: `Which alternative does the Bayes rule choose, and what is its expected value?${difficulty === 'hard' && isUnique ? ' Which one has the best worst case?' : ''}`,
				givenTables: [
					{
						head: ['Probability', ...chances.map((chance) => percent(chance))],
						rows: values.map((row, index) => [names[index], ...row.map((value) => short(value))])
					}
				],
				fields: [
					{
						id: 'choice',
						label: 'Choice',
						german: 'Bayes-Regel (μ-Regel)',
						format: choice(names),
						answer: top
					},
					euroField({
						id: 'mean',
						label: 'Expected value in €',
						german: 'Erwartungswert',
						value: Math.max(...means),
						scale: 200
					}),
					...(difficulty === 'hard' && isUnique
						? [
								{
									id: 'careful',
									label: 'Best worst case',
									german: 'Maximin-Regel',
									format: choice(names),
									answer: names[careful.indexOf(worst)]
								}
							]
						: [])
				],
				hint: formula('μ = Σ p_{s} · x_{s}'),
				explanation: [
					`Expected values: ${means.map((mean, index) => `${names[index]} ${euro(mean)}`).join(', ')}.`,
					showAll
						? 'The rule ignores the risk, so it only fits somebody risk-neutral.'
						: 'The rule only looks at the expected value (risikoneutral).',
					...(difficulty === 'hard' && isUnique
						? [
								`Worst cases: ${careful.map((value, index) => `${names[index]} ${short(value)}`).join(', ')}.`
							]
						: [])
				]
			};
		},

		...quizGenerators<'attitude' | 'terms'>({
			attitude: {
				easy: [
					...classify('Which attitude to risk is it?', attitudes, [
						{
							text: 'Somebody prefers €50 for sure to a coin toss for €100 or nothing.',
							answer: 'Risk-averse',
							why: 'The expected value is the same, but certainty is preferred (risikoavers).'
						},
						{
							text: 'Somebody only compares expected values.',
							answer: 'Risk-neutral',
							why: 'Risk neither attracts nor scares them (risikoneutral).'
						},
						{
							text: 'Somebody pays €60 for a coin toss for €100 or nothing.',
							answer: 'Risk-seeking',
							why: 'They pay more than the expected value for the chance (risikofreudig).'
						}
					]),
					{
						text: 'What is true for a risk-averse person?',
						correct: ['Their utility function is concave', 'Their risk premium is positive'],
						wrong: [
							'They never take any risk',
							'Their certainty equivalent is above the expected value'
						],
						why: 'They accept risks if they are paid enough for them.'
					}
				],
				medium: [
					...classify('Which attitude to risk is it?', attitudes, [
						{
							text: 'The utility function is u(x) = x².',
							answer: 'Risk-seeking',
							why: 'It is convex for positive amounts: every further euro brings more utility.'
						},
						{
							text: 'The utility function is u(x) = 4x + 7.',
							answer: 'Risk-neutral',
							why: 'For a linear function, the expected utility only depends on the expected value.'
						},
						{
							text: 'The utility function is u(x) = ln(x).',
							answer: 'Risk-averse',
							why: 'It is concave: every further euro brings less utility.'
						},
						{
							text: 'The certainty equivalent is below the expected value.',
							answer: 'Risk-averse',
							why: 'They give up some money for certainty. The difference is the risk premium.'
						}
					]),
					{
						text: 'Which utility functions belong to a risk-averse person (x > 0)?',
						correct: ['u(x) = √x', 'u(x) = −1 / x', 'u(x) = ln(x)'],
						wrong: ['u(x) = 3x', 'u(x) = eˣ'],
						why: 'A concave function has a negative second derivative.'
					}
				],
				hard: [
					...classify('Which attitude to risk is it?', attitudes, [
						{
							text: 'The second derivative of the utility function is positive.',
							answer: 'Risk-seeking',
							why: 'The function is convex, so the marginal utility rises.'
						},
						{
							text: 'Φ = μ + 0 · σ',
							answer: 'Risk-neutral',
							why: 'The standard deviation has no influence.'
						},
						{
							text: 'In the μ-σ diagram, lines of equal value rise.',
							answer: 'Risk-averse',
							why: 'More risk has to be made up for by a higher expected value.'
						},
						{
							text: 'Somebody pays more for a full insurance than the expected damage.',
							answer: 'Risk-averse',
							why: 'That is why insurance companies can cover their costs.'
						}
					]),
					{
						text: 'The utility function u is replaced by 3 · u + 10. What changes?',
						correct: ['The numbers of the expected utility'],
						wrong: [
							'The choice between two lotteries',
							'The certainty equivalents',
							'The attitude to risk'
						],
						why: 'A positive linear transformation keeps all decisions. That is why the size of utility alone means nothing.'
					}
				]
			},
			terms: {
				easy: [
					{
						text: 'What is the difference between risk and uncertainty in decision theory?',
						answer: 'With risk, the probabilities are known',
						wrong: [
							'With risk, the outcomes are unknown',
							'With uncertainty, only losses are possible',
							'There is no difference'
						],
						why: 'Entscheidung unter Risiko needs probabilities. Without them, there are only rules such as Maximin.'
					},
					{
						text: 'What is the certainty equivalent (Sicherheitsäquivalent)?',
						answer: 'The sure amount that is as good as the lottery',
						wrong: [
							'The expected value of the lottery',
							'The lowest outcome of the lottery',
							'The price of the lottery'
						],
						why: 'Below this price, somebody would buy the lottery, and above it, they would sell it.'
					},
					{
						text: 'Which values does the μ-σ rule use?',
						correct: ['Expected value', 'Standard deviation'],
						wrong: ['Highest outcome', 'Number of outcomes'],
						why: 'Everything else about the distribution is ignored.'
					}
				],
				medium: [
					{
						text: 'What does the density of a normal distribution contain?',
						correct: [
							'The expected value as the position of its peak',
							'The variance in the denominator of the exponent'
						],
						wrong: [
							'The probability of a single value as its height',
							'The standard deviation as its highest point'
						],
						why: 'f(x) = 1 / √(2πσ²) · e^{−(x − μ)² / (2σ²)}. Probabilities are areas below the curve.'
					},
					{
						text: 'When does the μ-σ rule agree with the expected utility?',
						answer: 'If returns are normally distributed, for example',
						wrong: [
							'If all outcomes are positive',
							'If there are only two alternatives',
							'Never, they contradict each other'
						],
						why: 'A normal distribution is completely described by both values. A quadratic utility function also works.'
					},
					{
						text: 'A has a higher μ and a lower σ than B. Who chooses A?',
						answer: 'Everybody who isn’t risk-seeking',
						wrong: [
							'Only somebody risk-neutral',
							'Only somebody with a certain risk aversion',
							'Nobody'
						],
						why: 'A dominates B: more return and less risk. The degree of risk aversion doesn’t matter.'
					}
				],
				hard: [
					{
						text: 'Which axioms does the expected utility theory (Bernoulli) need?',
						correct: ['Complete and transitive order', 'Continuity', 'Independence'],
						wrong: ['Normal distribution of the outcomes', 'Risk aversion'],
						why: 'Whoever accepts the axioms acts as if they maximize an expected utility. Any attitude to risk is possible.'
					},
					{
						text: 'The exponent of a normal density is −(x − 6)² / 32. What is the standard deviation?',
						answer: '4',
						wrong: ['16', '32', '6'],
						why: 'The denominator is 2σ² = 32, so σ² = 16 and σ = 4. The expected value is 6.'
					},
					{
						text: 'In a famous game, the prize doubles until the first heads. Its expected value is infinite, but people pay only little. What explains it?',
						answer: 'Falling marginal utility',
						wrong: ['Wrong probabilities', 'Interest on the prize', 'The fees of the casino'],
						why: 'With this St. Petersburg paradox, Bernoulli justified the use of the logarithm as a utility function.'
					}
				]
			}
		})
	}
};
