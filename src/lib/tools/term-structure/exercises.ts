import { bondPayments, internalRate } from '#lib/finance/math.js';
import { euro, euroField, percent, rateField, short, show, step } from '#lib/finance/numbers.js';
import { formula, type FinanceVisual } from '#lib/finance/visual.js';
import { int, pick, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

export const shapes = ['Normal', 'Inverse', 'Flat', 'Irregular'] as const;
type Shape = (typeof shapes)[number];
const germanShapes: Record<Shape, string> = {
	Normal: 'normale Zinsstruktur: längere Laufzeiten bringen mehr',
	Inverse: 'inverse Zinsstruktur: längere Laufzeiten bringen weniger',
	Flat: 'flache Zinsstruktur',
	Irregular: 'unregelmäßige Zinsstruktur'
};

export function shapeOf(rates: readonly number[]): Shape {
	const steps = rates
		.slice(1)
		.map((rate, index) => Math.sign(Number((rate - rates[index]).toFixed(9))));
	if (steps.every((step) => step === 0)) return 'Flat';
	if (steps.every((step) => step > 0)) return 'Normal';
	if (steps.every((step) => step < 0)) return 'Inverse';
	return 'Irregular';
}

/** Rate from year `from` to year `to`, given the spot rates from today. */
export const forwardRate = (spots: readonly number[], from: number, to: number) =>
	((1 + spots[to - 1]) ** to / (1 + spots[from - 1]) ** from) ** (1 / (to - from)) - 1;

/** Spot rates from coupon bonds with terms of 1, 2, … years. Prices for a nominal value of 1. */
export function bootstrap(bonds: readonly { coupon: number; price: number }[]): number[] {
	const factors: number[] = [];
	return bonds.map(({ coupon, price }, index) => {
		const known = factors.reduce((sum, factor) => sum + factor * coupon, 0);
		factors.push((price - known) / (1 + coupon));
		return factors[index] ** (-1 / (index + 1)) - 1;
	});
}

export const presentValue = (spots: readonly number[], payments: readonly number[]) =>
	payments.reduce((sum, payment, index) => sum + payment / (1 + spots[index]) ** (index + 1), 0);

function randomSpots(rng: Rng, count: number): number[] {
	const direction = pick(rng, [1, 1, -1]);
	let rate = direction > 0 ? step(rng, 0.008, 0.026, 0.002) : step(rng, 0.036, 0.052, 0.002);
	return Array.from({ length: count }, (_, index) => {
		if (index) rate += direction * step(rng, 0.002, 0.007, 0.001);
		return Number(rate.toFixed(4));
	});
}

const spotTable = (spots: readonly number[], first = 1) => ({
	head: ['Term in years', ...spots.map((_, index) => String(first + index))],
	rows: [['Spot rate', ...spots.map((rate) => percent(rate))]]
});

type Kind =
	'shape' | 'spot' | 'price' | 'bootstrap' | 'forward' | 'from-forward' | 'interpolate' | 'terms';

export const termStructureTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'term-structure',
	kinds: {
		shape: 'Shape of the curve',
		spot: 'Spot rates',
		price: 'Prices with a yield curve',
		bootstrap: 'Spot rates from coupon bonds',
		forward: 'Forward rates',
		'from-forward': 'Spot rates from forward rates',
		interpolate: 'Interpolation',
		terms: 'Terms and relations'
	},
	difficulties: {
		easy: 'Read or one formula',
		medium: 'Several steps',
		hard: 'Three years and more'
	},
	targetSeconds: {
		shape: 25,
		spot: 60,
		price: 80,
		bootstrap: 90,
		forward: 70,
		'from-forward': 60,
		interpolate: 45,
		terms: 25
	},
	generators: {
		shape(rng, difficulty) {
			const shape = pick(rng, shapes);
			const count = 5;
			let rates: number[];
			do {
				const base = step(rng, 0.018, 0.04, 0.001);
				rates = Array.from({ length: count }, (_, index) =>
					Number(
						(shape === 'Flat'
							? base
							: shape === 'Irregular'
								? base + int(rng, -8, 8) / 1000
								: base + ((shape === 'Normal' ? 1 : -1) * index * int(rng, 3, 5)) / 1000
						).toFixed(4)
					)
				);
			} while (shapeOf(rates) !== shape);
			const field = {
				id: 'shape',
				label: 'Shape',
				german: 'Zinsstruktur',
				format: choice(shapes),
				answer: shape as string
			};
			const explanation = [`${shape} (${germanShapes[shape]}).`];
			if (difficulty === 'easy')
				return {
					question: 'Which shape does this yield curve have?',
					figure: {
						type: 'chart',
						series: [
							{
								name: 'Spot rates',
								points: rates.map((rate, index) => [index + 1, rate * 100] as const)
							}
						],
						xLabel: 'Term in years',
						yLabel: 'Spot rate in %',
						xStep: 1,
						yStep: 1,
						dots: true
					},
					fields: [field],
					explanation
				};
			if (difficulty === 'medium')
				return {
					question: 'Which shape does this yield curve have?',
					givenTables: [spotTable(rates)],
					fields: [field],
					explanation
				};
			// Prices of zero-coupon bonds always fall with the term if rates are positive, so it takes a calculation.
			const three = rates.slice(0, 3);
			const short3 = shapeOf(three);
			return {
				question:
					'These are the prices of zero-coupon bonds, in percent. Which shape does the yield curve have?',
				givenTables: [
					{
						head: ['Term in years', '1', '2', '3'],
						rows: [
							[
								'Price in %',
								...three.map((rate, index) => show(100 / (1 + rate) ** (index + 1), 3))
							]
						]
					}
				],
				fields: [{ ...field, answer: short3 }],
				hint: formula('y_{t} = (100 / price)^{1/t} − 1'),
				explanation: [
					`The spot rates are ${three.map((rate) => percent(rate, 2)).join(', ')}.`,
					`${short3} (${germanShapes[short3]}).`
				]
			};
		},

		spot(rng, difficulty) {
			const spots = randomSpots(rng, 4);
			const t = int(rng, 2, 4);
			const quote = Math.round(1e4 / (1 + spots[t - 1]) ** t) / 100;
			const rate = (100 / quote) ** (1 / t) - 1;
			const hint = formula(
				'y_{t} = (N / price)^{1/t} − 1',
				'Present value: payment / (1 + y_{t})^{t}'
			);
			const rateOf = rateField({
				id: 'rate',
				label: `Spot rate for ${t} years in %`,
				german: 'Kassazins (Spot Rate)',
				value: rate,
				mistakes: [
					{ value: 100 / quote - 1, note: 'That is the return for the whole time.' },
					{ value: (100 / quote - 1) / t, note: 'Use compound interest.' }
				]
			});
			if (difficulty === 'easy')
				return {
					question: `A zero-coupon bond over ${t} years costs ${show(quote)}% of its nominal value. Which spot rate follows from that?`,
					fields: [rateOf],
					hint,
					explanation: [`(100 / ${show(quote)})^{1/${t}} − 1 = ${percent(rate, 2)}.`]
				};
			const amount = int(rng, 9, 88) * 150;
			if (difficulty === 'medium')
				return {
					question: `You will receive ${euro(amount)} in ${t} years. What is this payment worth today?`,
					givenTables: [spotTable(spots)],
					fields: [
						euroField({
							id: 'value',
							label: 'Present value in €',
							german: 'Barwert',
							value: amount / (1 + spots[t - 1]) ** t,
							mistakes: [
								{ value: amount / (1 + spots[0]) ** t, note: 'Use the rate for the right term.' },
								{
									value: amount / spots.slice(0, t).reduce((product, y) => product * (1 + y), 1),
									note: 'The spot rate already applies to all years. Don’t multiply different ones.'
								}
							]
						})
					],
					hint,
					explanation: [
						`${short(amount)} / ${short(1 + spots[t - 1])}^{${t}} = ${euro(amount / (1 + spots[t - 1]) ** t)}.`
					]
				};
			const later = 1;
			const value = (amount / (1 + spots[t - 1]) ** t) * (1 + spots[0]);
			return {
				question: `You will receive ${euro(amount)} in ${t} years. What is this payment worth in one year, if you calculate with today’s rates?`,
				givenTables: [spotTable(spots)],
				fields: [
					euroField({
						id: 'value',
						label: `Value at t = ${later} in €`,
						german: 'Wert in einem Jahr',
						value,
						mistakes: [
							{
								value: amount / (1 + spots[t - 1]) ** (t - 1),
								note: 'That rate applies from today on, not from t = 1 on.'
							},
							{ value: amount / (1 + spots[t - 1]) ** t, note: 'That is the value today.' }
						]
					})
				],
				hint: formula('Value today · (1 + y_{1})'),
				explanation: [
					`Today: ${short(amount)} / ${short(1 + spots[t - 1])}^{${t}} = ${euro(amount / (1 + spots[t - 1]) ** t)}.`,
					`One year later: · ${short(1 + spots[0])} = ${euro(value)}. It is the same as discounting with the forward rate from t = 1 to t = ${t}.`
				]
			};
		},

		price(rng, difficulty) {
			const years = { easy: 2, medium: 3, hard: 3 }[difficulty];
			const spots = randomSpots(rng, years);
			const nominal = pick(rng, [100, 500, 1000]);
			const coupon = step(rng, 0.01, 0.07, 0.005);
			const payments = bondPayments(nominal, coupon, years);
			const price = presentValue(spots, payments);
			const hint = formula('Price = Σ payment / (1 + y_{t})^{t}');
			const field = euroField({
				id: 'price',
				label: 'Price in €',
				german: 'Fairer Preis',
				value: price,
				mistakes: [
					{
						value: presentValue(
							spots.map(() => spots[years - 1]),
							payments
						),
						note: 'Every payment has its own rate.'
					},
					{ value: nominal * (1 + coupon * years), note: 'Discount the payments.' }
				]
			});
			const steps = `${payments.map((payment, index) => `${short(payment)} / ${short(1 + spots[index])}^{${index + 1}}`).join(' + ')} = ${euro(price)}.`;
			if (difficulty !== 'hard')
				return {
					question: `A bond pays ${percent(coupon)} per year on ${euro(nominal)} for ${years} years. How much is it worth?`,
					givenTables: [spotTable(spots)],
					fields: [field],
					hint,
					explanation: [steps]
				};
			const exact = internalRate([-price, ...payments]);
			return {
				question: `A bond pays ${percent(coupon)} per year on ${euro(nominal)} for ${years} years. How much is it worth, and is its yield above or below the spot rate for ${years} years?`,
				givenTables: [spotTable(spots)],
				fields: [
					field,
					{
						id: 'side',
						label: 'The yield is',
						german: 'Yield to Maturity',
						format: choice(['Above', 'Below']),
						answer: exact > spots[years - 1] ? 'Above' : 'Below'
					}
				],
				hint,
				explanation: [
					steps,
					`The yield is ${percent(exact, 3)}. It is an average of all spot rates, in which the last one has the largest weight. So it lies ${exact > spots[years - 1] ? 'above' : 'below'} the last one if the curve ${exact > spots[years - 1] ? 'falls' : 'rises'}.`
				]
			};
		},

		bootstrap(rng, difficulty) {
			const years = difficulty === 'hard' ? 3 : 2;
			const spots = randomSpots(rng, years);
			const bonds = spots.map((_, index) => {
				const coupon = index === 0 && difficulty === 'easy' ? 0 : step(rng, 0.01, 0.06, 0.005);
				return {
					coupon,
					price: Math.round(presentValue(spots, bondPayments(1, coupon, index + 1)) * 1e4) / 1e4
				};
			});
			const exact = bootstrap(bonds);
			const names = 'ABC';
			return {
				question: `${years === 2 ? 'Two' : 'Three'} bonds with a nominal value of €100 are traded. Which spot rates follow from their prices?`,
				givenTables: [
					{
						head: ['Bond', 'Term', 'Coupon', 'Price'],
						rows: bonds.map(({ coupon, price }, index) => [
							names[index],
							`${index + 1} ${index ? 'years' : 'year'}`,
							coupon ? percent(coupon) : 'none',
							`€${show(price * 100)}`
						])
					}
				],
				fields: exact.map((rate, index) =>
					rateField({
						id: `y${index + 1}`,
						label: `Spot rate for ${index + 1} ${index ? 'years' : 'year'} in %`,
						german: 'Kassazins',
						value: rate,
						scale: 40,
						mistakes: index
							? [
									{
										value: internalRate([
											-bonds[index].price,
											...bondPayments(1, bonds[index].coupon, index + 1)
										]),
										note: 'That is the yield. Discount the earlier coupons with their own spot rates.'
									}
								]
							: []
					})
				),
				hint: formula(
					'One year: y_{1} = (Z + N) / price − 1',
					'Then: price − present values of the earlier coupons = (Z + N) / (1 + y_{n})^{n}'
				),
				explanation: exact.map((rate, index) => {
					const { coupon, price } = bonds[index];
					const known = presentValue(
						exact,
						Array.from({ length: index }, () => coupon * 100)
					);
					return index === 0
						? `y_{1} = ${short(100 * (1 + coupon))} / ${show(price * 100)} − 1 = ${percent(rate, 3)}.`
						: `Earlier coupons of ${names[index]}: ${show(known, 3)}. y_{${index + 1}} = (${short(100 * (1 + coupon))} / ${show(price * 100 - known, 3)})^{1/${index + 1}} − 1 = ${percent(rate, 3)}.`;
				})
			};
		},

		forward(rng, difficulty) {
			const spots = randomSpots(rng, difficulty === 'easy' ? 2 : 5);
			const [from, to] =
				difficulty === 'easy'
					? [1, 2]
					: difficulty === 'medium'
						? pick(rng, [
								[2, 3],
								[3, 4],
								[4, 5]
							])
						: pick(rng, [
								[1, 3],
								[2, 4],
								[1, 4],
								[2, 5],
								[3, 5]
							]);
			const rate = forwardRate(spots, from, to);
			const hint = formula('(1 + f)^{l−s} = (1 + y_{l})^{l} / (1 + y_{s})^{s}');
			const field = rateField({
				id: 'forward',
				label: 'Forward rate per year in %',
				german: 'Terminzins (Forward Rate)',
				value: rate,
				scale: 15,
				mistakes: [
					{ value: spots[to - 1] - spots[from - 1], note: 'Compare the values after both terms.' },
					{
						value: (spots[to - 1] + spots[from - 1]) / 2,
						note: 'It isn’t the mean of both rates.'
					},
					...(to - from > 1
						? [
								{
									value: (1 + rate) ** (to - from) - 1,
									note: 'That is for the whole time. Take the root.'
								}
							]
						: [])
				]
			});
			const steps = `(${short(1 + spots[to - 1])}^{${to}} / ${short(1 + spots[from - 1])}^{${from}})^{1/${to - from}} − 1 = ${percent(rate, 3)}.`;
			if (difficulty !== 'hard')
				return {
					question: `Which rate from t = ${from} to t = ${to} is contained in today’s spot rates?`,
					givenTables: [spotTable(spots)],
					fields: [field],
					hint,
					explanation: [
						steps,
						`Investing for ${to} years has to bring as much as investing for ${from} and then again at the forward rate.`
					]
				};
			const amount = int(rng, 6, 48) * 1000;
			return {
				question: `In ${from === 1 ? 'one year' : `${from} years`}, you will need a loan of ${euro(amount)}, which you pay back with all interest at t = ${to}. The bank fixes the rate today, by the forward rate. What is the rate per year, and how much do you pay back?`,
				givenTables: [spotTable(spots)],
				fields: [
					field,
					euroField({
						id: 'back',
						label: 'Repayment in €',
						german: 'Rückzahlung',
						value: amount * (1 + rate) ** (to - from)
					})
				],
				hint,
				explanation: [
					steps,
					`${short(amount)} · ${short(1 + rate, 6)}^{${to - from}} = ${euro(amount * (1 + rate) ** (to - from))}.`
				]
			};
		},

		'from-forward'(rng, difficulty) {
			const spots = randomSpots(rng, difficulty === 'hard' ? 5 : difficulty === 'medium' ? 3 : 2);
			const rounded = (from: number, to: number) => Number(forwardRate(spots, from, to).toFixed(4));
			const hint = formula(
				'(1 + y_{l})^{l} = (1 + y_{s})^{s} · (1 + f)^{l−s}',
				'(1 + y_{s})^{s} = (1 + y_{l})^{l} / (1 + f)^{l−s}'
			);
			const spotField = (term: number, value: number, forward: number) =>
				rateField({
					id: `spot-${term}`,
					label: `Spot rate for ${term} ${term === 1 ? 'year' : 'years'} in %`,
					german: 'Kassazinssatz (Spot Rate)',
					value,
					mistakes: [{ value: forward, note: 'That is the forward rate, for later years only.' }]
				});
			if (difficulty === 'hard') {
				const [early, late] = [rounded(1, 3), rounded(3, 5)];
				const third = (1 + spots[2]) ** 3;
				const [first, fifth] = [
					third / (1 + early) ** 2 - 1,
					(third * (1 + late) ** 2) ** (1 / 5) - 1
				];
				return {
					question: `The spot rate for 3 years is ${percent(spots[2])}. The forward rates are ${percent(early)} per year from t = 1 to t = 3, and ${percent(late)} per year from t = 3 to t = 5. Which spot rates follow for 1 year and for 5 years?`,
					fields: [spotField(1, first, early), spotField(5, fifth, late)],
					hint,
					explanation: [
						`y_{1} = ${short(1 + spots[2])}^{3} / ${short(1 + early)}^{2} − 1 = ${percent(first, 3)}.`,
						`y_{5} = (${short(1 + spots[2])}^{3} · ${short(1 + late)}^{2})^{1/5} − 1 = ${percent(fifth, 3)}.`
					]
				};
			}
			const forwards = spots.slice(1).map((_, index) => rounded(index + 1, index + 2));
			const factors = [1 + spots[0]];
			for (const forward of forwards) factors.push(factors.at(-1)! * (1 + forward));
			const later = factors.slice(1).map((factor, index) => factor ** (1 / (index + 2)) - 1);
			return {
				question: `The spot rate for 1 year is ${percent(spots[0])}. ${
					forwards.length === 1
						? `The forward rate from t = 1 to t = 2 is ${percent(forwards[0])}. What is the spot rate for 2 years?`
						: `The forward rates are ${percent(forwards[0])} from t = 1 to t = 2, and ${percent(forwards[1])} from t = 2 to t = 3. What are the spot rates for 2 and for 3 years?`
				}`,
				fields: later.map((rate, index) => spotField(index + 2, rate, forwards[index])),
				hint,
				explanation: [
					...later.map(
						(rate, index) =>
							`y_{${index + 2}} = (${[spots[0], ...forwards.slice(0, index + 1)].map((r) => short(1 + r)).join(' · ')})^{1/${index + 2}} − 1 = ${percent(rate, 3)}.`
					),
					'A spot rate is the geometric mean of the rates of all single years.'
				]
			};
		},

		interpolate(rng, difficulty) {
			const [low, high] = pick(rng, [
				[2, 5],
				[3, 7],
				[5, 10],
				[1, 4],
				[4, 9]
			]);
			const [first, last] = randomSpots(rng, 2);
			const end = Number((last + pick(rng, [0, 0.003, 0.004])).toFixed(4));
			const t =
				difficulty === 'easy'
					? int(rng, low + 1, high - 1)
					: int(rng, low, high - 1) + pick(rng, [0.25, 0.5, 0.75]);
			const rate = first + ((t - low) / (high - low)) * (end - first);
			const hint = formula('y_{t} = y_{a} + (t − a) / (b − a) · (y_{b} − y_{a})');
			const field = rateField({
				id: 'rate',
				label: `Spot rate for ${t} years in %, three decimals`,
				german: 'Lineare Interpolation',
				value: rate,
				decimals: 3,
				mistakes: [
					{ value: (first + end) / 2, note: 'Weight the rates by the distance.' },
					{
						value: end - ((t - low) / (high - low)) * (end - first),
						note: 'You started from the wrong end.'
					}
				]
			});
			const steps = `${percent(first)} + (${t} − ${low}) / (${high} − ${low}) · (${percent(end)} − ${percent(first)}) = ${percent(rate, 3)}.`;
			const question = `The spot rate is ${percent(first)} for ${low} ${low === 1 ? 'year' : 'years'} and ${percent(end)} for ${high} years.`;
			if (difficulty !== 'hard')
				return {
					question: `${question} Estimate the one for ${t} years by linear interpolation.`,
					fields: [field],
					hint,
					explanation: [steps]
				};
			const amount = int(rng, 11, 92) * 200;
			return {
				question: `${question} Estimate the one for ${t} years by linear interpolation. What is a payment of ${euro(amount)} in ${t} years worth today?`,
				fields: [
					field,
					euroField({
						id: 'value',
						label: 'Present value in €',
						german: 'Barwert',
						value: amount / (1 + rate) ** t
					})
				],
				hint,
				explanation: [
					steps,
					`${short(amount)} / ${short(1 + rate, 6)}^{${t}} = ${euro(amount / (1 + rate) ** t)}.`
				]
			};
		},

		...quizGenerators<'terms'>({
			terms: {
				easy: [
					{
						text: 'What is a spot rate (Kassazins)?',
						answer: 'The rate from today until a single payment',
						wrong: [
							'The rate for a loan that starts later',
							'The average coupon of all bonds',
							'The rate for one day only'
						],
						why: 'Zero-coupon bonds show it directly, as they have only one payment.'
					},
					{
						text: 'What does a yield curve (Zinsstrukturkurve) show?',
						answer: 'The rate depending on the term',
						wrong: [
							'The rate over the last years',
							'The price depending on the coupon',
							'The rate depending on the rating'
						],
						why: 'It is a snapshot of one day, for bonds of the same risk.'
					},
					{
						text: 'With a normal yield curve, what is true?',
						correct: [
							'Longer terms have higher rates',
							'Forward rates are above the spot rate of the shorter term'
						],
						wrong: ['Rates have been rising for years', 'All bonds trade at par'],
						why: 'The curve says nothing about the past. To reach the higher long rate, the later years have to bring more.'
					}
				],
				medium: [
					{
						text: 'When is the yield to maturity of every bond the same as the market rate?',
						answer: 'If the yield curve is flat',
						wrong: [
							'If the yield curve is normal',
							'If all bonds have the same coupon',
							'If the bonds run for less than a year'
						],
						why: 'Otherwise, bonds of the same term but with different coupons have different yields, as their payments have other weights.'
					},
					{
						text: 'What could explain that longer terms usually have higher rates?',
						correct: [
							'Investors want a premium for tying up their money longer',
							'Investors expect rising rates'
						],
						wrong: [
							'Longer bonds have fewer payments',
							'Banks aren’t allowed to pay the same rates'
						],
						why: 'These are the liquidity preference and the expectation theory (Liquiditätspräferenz- und Erwartungstheorie).'
					},
					{
						text: 'Why can’t you simply discount all coupons with the rate for the longest term?',
						answer: 'Earlier payments could be invested at other rates',
						wrong: [
							'Coupons aren’t paid for certain',
							'The nominal value is larger than the coupons',
							'The longest term has no rate'
						],
						why: 'Each payment is like a zero-coupon bond of its own, with the rate for its term.'
					}
				],
				hard: [
					{
						text: 'The spot rate for 2 years is below the one for 1 year. What is true?',
						correct: [
							'The forward rate from year 1 to 2 is below both',
							'The curve is inverse there'
						],
						wrong: [
							'The forward rate has to be negative',
							'The second year brings more than the first one'
						],
						why: 'The rate for 2 years is roughly the mean of the first year and the forward rate. So the second year has to bring less.'
					},
					{
						text: 'A bank offers a forward loan below the forward rate from the spot rates. What can you do?',
						answer: 'Make a gain without risk by combining it with spot deals',
						wrong: [
							'Nothing, forward rates are only forecasts',
							'Wait until the spot rates fall',
							'Only profit if rates rise later'
						],
						why: 'Borrow for the short term, invest for the long term, and take the forward loan to pay back the first one. That is arbitrage.'
					},
					{
						text: 'What does an inverse yield curve often signal?',
						answer: 'Investors expect falling rates and a weaker economy',
						wrong: [
							'Investors expect high inflation for decades',
							'The government can’t pay its debt any more',
							'Long bonds are sold without a coupon'
						],
						why: 'Many buy long bonds to keep today’s rates, which lowers the long rates.'
					}
				]
			}
		})
	}
};
