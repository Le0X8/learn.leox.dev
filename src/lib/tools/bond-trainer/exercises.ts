import {
	actualDays,
	bondPayments,
	bondPrice,
	duration,
	formatDay,
	internalRate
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
import { int, pick, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

const priceHint = formula(
	'Price = Σ coupon / (1 + i)^{t} + nominal value / (1 + i)^{n}',
	'= coupon · RBF(i, n) + nominal value · (1 + i)^{−n}'
);

type Kind = 'price' | 'zero' | 'yield' | 'accrued' | 'duration' | 'sensitivity' | 'terms';

export const bondTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'bond-trainer',
	kinds: {
		price: 'Price of a bond',
		zero: 'Zero-coupon bonds',
		yield: 'Yield and level of the price',
		accrued: 'Accrued interest',
		duration: 'Duration',
		sensitivity: 'What if the rate changes?',
		terms: 'Terms and relations'
	},
	difficulties: {
		easy: 'One formula',
		medium: 'Several steps',
		hard: 'Unknown values and comparisons'
	},
	targetSeconds: {
		price: 80,
		zero: 55,
		yield: 60,
		accrued: 70,
		duration: 110,
		sensitivity: 80,
		terms: 25
	},
	generators: {
		price(rng, difficulty) {
			const nominal = pick(rng, [500, 1000, 2000, 5000]);
			const coupon = step(rng, 0.01, 0.075, 0.005);
			const market = step(rng, 0.015, 0.075, 0.005) + 0.0025;
			const years = { easy: 3, medium: int(rng, 5, 14), hard: int(rng, 4, 9) }[difficulty];
			const payments = bondPayments(nominal, coupon, years);
			const price = bondPrice(market, payments);
			const calculation = `${short(nominal * coupon)} · RBF(${percent(market)}, ${years}) + ${short(nominal)} / ${short(1 + market)}^{${years}} = ${euro(price)}.`;
			const priceField = euroField({
				id: 'price',
				label: 'Price in €',
				german: 'Fairer Preis',
				value: price,
				mistakes: [
					{ value: nominal + nominal * coupon * years, note: 'Discount the payments.' },
					{ value: price - nominal / (1 + market) ** years, note: 'The repayment is missing.' },
					{
						value: bondPrice(coupon, bondPayments(nominal, market, years)),
						note: 'You swapped the coupon and the market rate.'
					}
				]
			});
			if (difficulty === 'hard') {
				const budget = Math.round((price * int(rng, 7, 44)) / 100) * 100 + 90;
				const count = Math.floor(budget / price);
				return {
					question: `A bond has a nominal value of ${euro(nominal)}, a yearly coupon of ${percent(coupon)}, and ${years} years left. The market rate is ${percent(market)}. How much does it cost, how many whole ones can you buy for ${euro(budget)}, and how much money is left?`,
					fields: [
						priceField,
						numberField({
							id: 'count',
							label: 'Bonds',
							german: 'Stückzahl',
							value: count,
							exact: true,
							mistakes: [
								{
									value: Math.ceil(budget / price),
									note: 'You can’t afford that many. Round down.'
								}
							]
						}),
						euroField({
							id: 'left',
							label: 'Money left in €',
							german: 'Restbetrag',
							value: budget - count * price,
							scale: budget
						})
					],
					hint: priceHint,
					explanation: [
						`Price: ${calculation}`,
						`${short(budget)} / ${show(price)} = ${show(budget / price)}, so ${count} bonds. ${euro(budget - count * price)} are left.`
					]
				};
			}
			return {
				question: `A bond has a nominal value of ${euro(nominal)}, a yearly coupon of ${percent(coupon)}, and ${years} years left. The market rate is ${percent(market)}. How much is it worth, and what is that in percent of the nominal value?`,
				...(difficulty === 'easy'
					? { givenTables: [flowTable([{ name: 'Payment in €', flows: payments, from: 1 }])] }
					: {}),
				fields: [
					priceField,
					rateField({ id: 'quote', label: 'Price in %', german: 'Kurs', value: price / nominal })
				],
				hint: priceHint,
				explanation: [
					difficulty === 'easy'
						? `${payments.map((payment, t) => `${short(payment)} / ${short(1 + market)}^{${t + 1}}`).join(' + ')} = ${euro(price)}.`
						: calculation,
					`${show(price)} / ${short(nominal)} = ${percent(price / nominal, 2)}, ${price > nominal ? 'above' : 'below'} par, as the coupon is ${price > nominal ? 'higher' : 'lower'} than the market rate.`
				]
			};
		},

		zero(rng, difficulty) {
			const nominal = pick(rng, [100, 1000, 10_000]);
			const years = int(rng, 3, 19);
			const market = step(rng, 0.012, 0.062, 0.002);
			const price = nominal / (1 + market) ** years;
			const hint = formula('Price = N / (1 + i)^{n}', 'Yield: (N / price)^{1/n} − 1');
			if (difficulty === 'easy')
				return {
					question: `A zero-coupon bond pays ${euro(nominal)} in ${years} years. The market rate is ${percent(market)}. How much is it worth today?`,
					fields: [
						euroField({
							id: 'price',
							label: 'Price in €',
							german: 'Barwert des Zerobonds',
							value: price,
							mistakes: [{ value: nominal / (1 + market * years), note: 'Use compound interest.' }]
						})
					],
					hint,
					explanation: [
						`${short(nominal)} / ${short(1 + market)}^{${years}} = ${euro(price)}. The buyer earns interest only through the difference to the nominal value.`
					]
				};
			const quote = Math.round((price / nominal) * 1e4) / 1e4;
			const exact = quote ** (-1 / years) - 1;
			if (difficulty === 'medium')
				return {
					question: `A zero-coupon bond has a price of ${percent(quote)} and runs for ${years} more years. What is its yield?`,
					fields: [
						rateField({
							id: 'yield',
							label: 'Yield in %',
							german: 'Rendite',
							value: exact,
							mistakes: [
								{ value: (1 / quote - 1) / years, note: 'Use compound interest.' },
								{ value: 1 / quote - 1, note: 'That is the return for the whole time.' }
							]
						})
					],
					hint,
					explanation: [`(1 / ${short(quote)})^{1/${years}} − 1 = ${percent(exact, 2)}.`]
				};
			const held = int(rng, 1, years - 1);
			const later = market + pick(rng, [-0.01, -0.006, 0.006, 0.01]);
			const sold = nominal / (1 + later) ** (years - held);
			const gain = (sold / price) ** (1 / held) - 1;
			return {
				question: `You buy a zero-coupon bond over ${years} years at a market rate of ${percent(market)}. The rate then changes to ${percent(later)}, and you sell it after ${held === 1 ? 'a year' : `${held} years`}. What is your return per year?`,
				fields: [
					rateField({
						id: 'return',
						label: 'Return per year in %',
						german: 'Realisierte Rendite',
						value: gain,
						mistakes: [
							{ value: market, note: 'That is only guaranteed if you keep it until the end.' },
							{ value: later, note: 'That is what the next owner earns.' },
							{ value: sold / price - 1, note: 'That is the return for the whole time.' }
						]
					})
				],
				hint,
				explanation: [
					`For a nominal value of ${short(nominal)}, you pay ${euro(price)} and get ${short(nominal)} / ${short(1 + later)}^{${years - held}} = ${euro(sold)}.`,
					`(${show(sold)} / ${show(price)})^{1/${held}} − 1 = ${percent(gain, 2)}. ${later < market ? 'As the rate fell, the bond became more valuable.' : 'As the rate rose, the bond lost value.'}`
				]
			};
		},

		yield(rng, difficulty) {
			const coupon = step(rng, 0.015, 0.075, 0.005);
			const other = pick(rng, [-0.012, -0.008, 0, 0.008, 0.012]);
			const market = Number((coupon + other).toFixed(4));
			const level = other === 0 ? 'At par' : other > 0 ? 'Below par' : 'Above par';
			if (difficulty === 'easy')
				return {
					question: `A bond has a coupon of ${percent(coupon)}, and comparable bonds yield ${percent(market)}. Without calculating: where is its price?`,
					fields: [
						{
							id: 'level',
							label: 'Price',
							german: 'Kursniveau',
							format: choice(['Below par', 'At par', 'Above par']),
							answer: level
						}
					],
					explanation: [
						{
							'At par':
								'Coupon and market rate are equal, so the bond is worth exactly its nominal value (Pari).',
							'Below par':
								'The coupon is too low for the market. Buyers only accept it at a lower price (unter pari).',
							'Above par':
								'The coupon is higher than the market rate, so buyers pay more (über pari).'
						}[level]
					]
				};
			const years = 2;
			const nominal = pick(rng, [100, 1000]);
			const price = Math.round(bondPrice(market, bondPayments(nominal, coupon, years)) * 10) / 10;
			const flows = [-price, ...bondPayments(nominal, coupon, years)];
			const exact = internalRate(flows);
			const [z, end] = [nominal * coupon, nominal * (1 + coupon)];
			const field = rateField({
				id: 'yield',
				label: 'Yield in %',
				german: 'Rendite (Yield to Maturity)',
				value: exact,
				mistakes: [
					{
						value: z / price,
						note: 'That is only the current yield. The repayment differs from the price, too.'
					},
					...(other === 0
						? []
						: [{ value: coupon, note: 'That is the coupon. It is only the yield at par.' }]),
					{ value: (z + (nominal - price) / years) / price, note: 'That is only a rough estimate.' }
				]
			});
			const explanation = [
				`With q = 1 + r: ${short(price)} · q² − ${short(z)} · q − ${short(end)} = 0.`,
				`q = ${short(z / price / 2, 6)} + √(${short(z / price / 2, 6)}² + ${short(end / price, 6)}) = ${show(1 + exact, 5)}, so the yield is ${percent(exact, 2)}.`
			];
			const hint = formula('Price = Z / q + (Z + N) / q²', 'q = a / 2 + √(a² / 4 + b)');
			if (difficulty === 'medium')
				return {
					question: `A bond with a nominal value of ${euro(nominal)} and a yearly coupon of ${percent(coupon)} costs ${euro(price)} and is paid back in two years. What is its yield?`,
					fields: [field],
					hint,
					explanation
				};
			const required = Number((exact + pick(rng, [-0.004, 0.004])).toFixed(4));
			const value = bondPrice(required, flows.slice(1));
			return {
				question: `A bond with a nominal value of ${euro(nominal)} and a yearly coupon of ${percent(coupon)} costs ${euro(price)} and is paid back in two years. You demand a return of ${percent(required)}. What is its yield, what is the most you would pay, and do you buy it?`,
				fields: [
					field,
					euroField({ id: 'most', label: 'Highest price in €', german: 'Preisobergrenze', value }),
					{
						id: 'buy',
						label: 'Buy',
						format: choice(['Yes', 'No']),
						answer: value > price ? 'Yes' : 'No'
					}
				],
				hint,
				explanation: [
					...explanation,
					`At ${percent(required)}, it is worth ${euro(value)}. ${value > price ? 'It is cheaper than that, and yields more than you demand.' : 'It costs more than that, and yields less than you demand.'}`
				]
			};
		},

		accrued(rng, difficulty) {
			const nominal = int(rng, 3, 60) * 1000;
			const coupon = step(rng, 0.0125, 0.0725, 0.005);
			const year = pick(rng, [2022, 2023, 2024, 2026, 2027]);
			const paid = { day: int(rng, 1, 28), month: int(rng, 1, 4), year };
			const bought = { day: int(rng, 1, 28), month: int(rng, 6, 12), year };
			const next = { ...paid, year: year + 1 };
			const days = actualDays(paid, bought);
			const length = actualDays(paid, next);
			const interest = nominal * coupon * (days / length);
			const quote = int(rng, 9100, 10_900) / 1e4;
			const hint = formula(
				'Accrued interest: coupon · days since the last coupon / days of the period',
				'Price paid (dirty): quoted price (clean) + accrued interest'
			);
			const interestField = euroField({
				id: 'interest',
				label: 'Accrued interest in €',
				german: 'Stückzinsen',
				value: interest,
				mistakes: [
					{
						value: nominal * coupon - interest,
						note: 'That is what the buyer keeps of the next coupon.'
					},
					{ value: nominal * coupon, note: 'That is the whole coupon.' },
					{
						value: nominal * quote * coupon * (days / length),
						note: 'Interest refers to the nominal value, not to the price.'
					}
				]
			});
			const start = `You buy bonds with a nominal value of ${euro(nominal)} and a coupon of ${percent(coupon)}, paid every year on ${formatDay(paid).slice(0, 6)}, for delivery on ${formatDay(bought)}.`;
			const steps = [
				`From ${formatDay(paid)} to ${formatDay(bought)}, there are ${days} days, and ${length} until the next coupon.`,
				`${short(nominal)} · ${short(coupon)} · ${days} / ${length} = ${euro(interest)}.`
			];
			if (difficulty === 'easy')
				return {
					question: `A bond with a nominal value of ${euro(nominal)} and a yearly coupon of ${percent(coupon)} is sold ${days} days after the last coupon. The coupon period has ${length} days. How much accrued interest does the buyer pay to the seller?`,
					fields: [interestField],
					hint,
					explanation: [
						steps[1],
						'The buyer will get the whole next coupon, so the seller is paid for their part of it.'
					]
				};
			const clean = nominal * quote;
			const fields = [
				numberField({
					id: 'days',
					label: 'Interest days',
					german: 'Zinstage (act/act)',
					value: days,
					exact: true,
					mistakes: [{ value: days + 1, note: 'The first day doesn’t count.' }]
				}),
				interestField,
				euroField({
					id: 'dirty',
					label: 'You pay in total, in €',
					german: 'Dirty Price',
					value: clean + interest,
					mistakes: [
						{ value: clean, note: 'Add the accrued interest.' },
						{ value: nominal + interest, note: 'The bonds don’t trade at par.' }
					]
				})
			];
			const dirtyStep = `Clean price: ${short(nominal)} · ${percent(quote)} = ${euro(clean)}. With the interest: ${euro(clean + interest)}.`;
			if (difficulty === 'medium')
				return {
					question: `${start} The price is ${percent(quote)}. How much accrued interest is due with \`act/act\`, and how much do you pay in total?`,
					fields,
					hint,
					explanation: [...steps, dirtyStep]
				};
			return {
				question: `${start} In total, you pay ${euro(clean + interest)}. How much of it is accrued interest (\`act/act\`), and at which price in percent were the bonds quoted?`,
				fields: [
					interestField,
					rateField({
						id: 'quote',
						label: 'Quoted price in %',
						german: 'Clean Price',
						value: quote,
						mistakes: [
							{ value: quote + interest / nominal, note: 'Subtract the accrued interest first.' }
						]
					})
				],
				hint,
				explanation: [
					...steps,
					`(${show(clean + interest)} − ${show(interest)}) / ${short(nominal)} = ${percent(quote)}.`
				]
			};
		},

		duration(rng, difficulty) {
			const nominal = pick(rng, [100, 1000]);
			const coupon = step(rng, 0.02, 0.08, 0.01);
			const market = step(rng, 0.025, 0.065, 0.005) + 0.002;
			const years = { easy: 2, medium: 3, hard: 4 }[difficulty];
			const payments = bondPayments(nominal, coupon, years);
			const values = payments.map((payment, index) => payment / (1 + market) ** (index + 1));
			const price = bondPrice(market, payments);
			const mac = duration(market, payments);
			const hint = formula('D = Σ t · present value of payment t / price', 'Modified: D / (1 + i)');
			return {
				question: `A bond pays ${percent(coupon)} on ${euro(nominal)} for ${years} years. The market rate is ${percent(market)}. Fill in the present values, then calculate the Macaulay duration${difficulty === 'hard' ? ' and the modified duration' : ''}.`,
				tables: [
					{
						head: ['t', 'Payment in €', 'Present value in €'],
						rows: payments.map((payment, index) => [
							String(index + 1),
							short(payment),
							euroField({
								id: `value-${index}`,
								label: `Present value of the payment at t = ${index + 1}`,
								value: values[index]
							})
						])
					}
				],
				fields: [
					numberField({
						id: 'duration',
						label: 'Duration in years, three decimals',
						german: 'Macaulay-Duration',
						value: mac,
						decimals: 3,
						mistakes: [
							{ value: years, note: 'Only a zero-coupon bond has a duration equal to its term.' },
							{ value: mac / (1 + market), note: 'That is the modified duration.' }
						]
					}),
					...(difficulty === 'hard'
						? [
								numberField({
									id: 'modified',
									label: 'Modified duration, three decimals',
									german: 'Modifizierte Duration',
									value: mac / (1 + market),
									decimals: 3
								})
							]
						: [])
				],
				hint,
				explanation: [
					`Price: ${values.map((value) => show(value)).join(' + ')} = ${euro(price)}.`,
					`D = (${values.map((value, index) => `${index + 1} · ${show(value)}`).join(' + ')}) / ${show(price)} = ${show(mac, 3)} years.`,
					'It is the average time until the money is back, weighted with the present values. So it is shorter than the term if there are coupons.',
					...(difficulty === 'hard'
						? [`Modified: ${show(mac, 3)} / ${short(1 + market)} = ${show(mac / (1 + market), 3)}.`]
						: [])
				]
			};
		},

		sensitivity(rng, difficulty) {
			const nominal = 1000;
			const market = step(rng, 0.02, 0.06, 0.005);
			const coupon = step(rng, 0.02, 0.07, 0.01);
			const years = int(rng, 4, 12);
			const payments = bondPayments(nominal, coupon, years);
			const price = bondPrice(market, payments);
			const modified = Number((duration(market, payments) / (1 + market)).toFixed(3));
			const change = pick(rng, [-0.01, -0.0075, -0.005, 0.005, 0.0075, 0.01]);
			const estimate = -modified * change;
			const hint = formula('ΔP / P ≈ −D_{mod} · Δi', 'D_{mod} = D / (1 + i)');
			const move = `${change > 0 ? 'rises' : 'falls'} by ${short(Math.abs(change) * 100)} percentage ${Math.abs(change) === 0.01 ? 'point' : 'points'}`;
			const relative = rateField({
				id: 'relative',
				label: 'Change of the price in %',
				german: 'Relative Kursänderung',
				value: estimate,
				scale: 5,
				mistakes: [{ value: -estimate, note: 'If the rate rises, the price falls.' }]
			});
			if (difficulty === 'easy')
				return {
					question: `A bond has a modified duration of ${modified}. The market rate ${move}. By how many percent does its price change, approximately?`,
					fields: [relative],
					hint,
					explanation: [`−${modified} · ${short(change * 100)}% = ${percent(estimate, 2)}.`]
				};
			const shown = Math.round(price * 100) / 100;
			const approximate = shown * (1 + estimate);
			if (difficulty === 'medium') {
				const macaulay = Number((modified * (1 + market)).toFixed(3));
				const mod = macaulay / (1 + market);
				return {
					question: `A bond costs ${euro(shown)} at a market rate of ${percent(market)} and has a Macaulay duration of ${macaulay} years. The rate ${move}. What is the modified duration, and what is the new price, approximately?`,
					fields: [
						numberField({
							id: 'modified',
							label: 'Modified duration, three decimals',
							german: 'Modifizierte Duration',
							value: mod,
							decimals: 3,
							mistakes: [{ value: macaulay, note: 'Divide by 1 + i.' }]
						}),
						euroField({
							id: 'price',
							label: 'New price in €',
							german: 'Approximierter Kurs',
							value: shown * (1 - mod * change),
							mistakes: [
								{ value: shown * (1 + mod * change), note: 'If the rate rises, the price falls.' },
								{ value: shown * (1 - macaulay * change), note: 'Use the modified duration.' }
							]
						})
					],
					hint,
					explanation: [
						`${macaulay} / ${short(1 + market)} = ${show(mod, 3)}.`,
						`${show(shown)} · (1 − ${show(mod, 3)} · ${short(change, 5)}) = ${euro(shown * (1 - mod * change))}.`
					]
				};
			}
			const exact = bondPrice(market + change, payments);
			return {
				question: `A bond pays ${percent(coupon)} on ${euro(nominal)} for ${years} years. At a market rate of ${percent(market)}, it costs ${euro(shown)}, and its modified duration is ${modified}. The rate ${move}. What is the new price by the approximation, and what is it exactly?`,
				fields: [
					euroField({
						id: 'approximate',
						label: 'Approximation in €',
						german: 'Approximation',
						value: approximate,
						mistakes: [
							{ value: shown * (1 - estimate), note: 'If the rate rises, the price falls.' }
						]
					}),
					euroField({
						id: 'exact',
						label: 'Exact price in €',
						german: 'Exakter Kurs',
						value: exact
					}),
					{
						id: 'side',
						label: 'The approximation is',
						format: choice(['Too low', 'Too high']),
						answer: 'Too low'
					}
				],
				hint: formula(
					'Approximation: P · (1 − D_{mod} · Δi)',
					'Exact: discount all payments with the new rate'
				),
				explanation: [
					`Approximation: ${show(shown)} · (1 − ${modified} · ${short(change, 5)}) = ${euro(approximate)}.`,
					`Exact: ${short(nominal * coupon)} · RBF(${percent(market + change)}, ${years}) + ${nominal} / ${short(1 + market + change)}^{${years}} = ${euro(exact)}.`,
					'The real curve is bent upwards (Konvexität), so a straight line is always below it. The duration is a cautious estimate in both directions.'
				]
			};
		},

		...quizGenerators<'terms'>({
			terms: {
				easy: [
					{
						text: 'What are other names for a bond in German?',
						correct: ['Anleihe', 'Rentenpapier', 'Schuldverschreibung', 'Obligation'],
						wrong: ['Stammaktie', 'Genossenschaftsanteil'],
						why: 'All of them are debt securities with fixed interest. Aktien are shares.'
					},
					{
						text: 'What does the coupon of a bond refer to?',
						answer: 'The nominal value',
						wrong: ['The current price', 'The issue price', 'The profit of the issuer'],
						why: 'So the payments stay the same even if the price changes. The yield refers to the price.'
					},
					{
						text: 'The market rate rises. What happens to the prices of existing bonds with a fixed coupon?',
						answer: 'They fall',
						wrong: ['They rise', 'They stay the same', 'It depends on the issuer'],
						why: 'New bonds pay more, so nobody would pay the old price for the lower coupon.'
					}
				],
				medium: [
					{
						text: 'Which bonds react the most to a change of the market rate?',
						correct: ['Bonds with a long term', 'Bonds with a low coupon'],
						wrong: ['Bonds with a short term', 'Bonds with a high nominal value'],
						why: 'Both have a long duration: most of the money comes late. The nominal value only scales the payments.'
					},
					{
						text: 'What is the duration of a zero-coupon bond?',
						answer: 'Its remaining term',
						wrong: ['Zero', 'Half of its term', 'Infinite'],
						why: 'There is only one payment, at the end.'
					},
					{
						text: 'A corporate bond yields more than a government bond with the same term. Why?',
						answer: 'Investors demand a premium for the risk of default',
						wrong: [
							'Companies pay interest more often',
							'Government bonds have a longer duration',
							'Its nominal value is higher'
						],
						why: 'The difference is the credit spread. It rises when the rating falls.'
					},
					{
						text: 'A bond has a denomination (Stückelung) of €1,000. What does that mean?',
						answer: 'You can only buy nominal values that are multiples of €1,000',
						wrong: [
							'Each paper always costs €1,000 on the exchange',
							'The company borrows €1,000 in total',
							'The coupon is paid once €1,000 of interest are reached'
						],
						why: 'The price may differ from the nominal value: at 97%, one paper costs €970.'
					}
				],
				hard: [
					{
						text: 'What is true for bonds of the same term and yield?',
						correct: [
							'The one with the higher coupon has the shorter duration',
							'The duration is never longer than the term'
						],
						wrong: [
							'The one with the higher coupon has the longer duration',
							'All of them have the same duration'
						],
						why: 'High coupons bring back more money early.'
					},
					{
						text: 'How could you rebuild the payments of a coupon bond with other papers?',
						answer: 'With a zero-coupon bond for each payment',
						wrong: [
							'With one zero-coupon bond over the average term',
							'With shares of the same issuer',
							'With two bonds of half the term'
						],
						why: 'If the prices differed, buying the cheaper and selling the more expensive combination would be a gain without risk (Arbitrage).'
					},
					{
						text: 'You keep a bond for exactly its duration. Why does a small change of the rate right after buying hardly matter?',
						answer: 'Lower prices and better reinvestment cancel each other out',
						wrong: [
							'The coupon adapts to the market',
							'The issuer pays the difference',
							'The price can’t change before the duration ends'
						],
						why: 'If the rate rises, the bond is worth less, but coupons earn more. That is called immunization.'
					}
				]
			}
		})
	}
};
