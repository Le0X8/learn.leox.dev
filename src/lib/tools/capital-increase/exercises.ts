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
import { quizGenerators } from '#lib/trainer/quiz.js';
import { simulateMachines } from './machines';

/** `a` old shares give the right to buy `b` young ones. */
function randomIssue(rng: Rng) {
	const [a, b] = pick(rng, [
		[3, 1],
		[5, 1],
		[7, 1],
		[8, 1],
		[5, 2],
		[7, 2],
		[7, 3],
		[8, 3]
	]);
	const unit = int(rng, 4, 45) * 10_000;
	const oldPrice = int(rng, 24, 130);
	const issue = Math.round((oldPrice * int(rng, 62, 88)) / 100);
	const mixed = (a * oldPrice + b * issue) / (a + b);
	return { a, b, old: a * unit, young: b * unit, oldPrice, issue, mixed, right: oldPrice - mixed };
}

const rightHint = formula(
	'Ratio: old shares : young shares = a : b',
	'Mixed price: M = (a · K_{old} + b · K_{young}) / (a + b)',
	'Right: K_{old} − M = (K_{old} − K_{young}) / (a / b + 1)'
);

type Kind = 'issue' | 'right' | 'wealth' | 'machines' | 'capacity' | 'reasons';

export const capitalIncreaseTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'capital-increase',
	kinds: {
		issue: 'Young shares and issue price',
		right: 'Mixed price and subscription right',
		wealth: 'What happens to shareholders',
		machines: 'Buying machines from depreciation',
		capacity: 'Limit of the capacity effect',
		reasons: 'Reasons and effects'
	},
	difficulties: {
		easy: 'One formula',
		medium: 'Several steps',
		hard: 'Unknown values and longer plans'
	},
	targetSeconds: { issue: 60, right: 65, wealth: 80, machines: 110, capacity: 50, reasons: 25 },
	generators: {
		issue(rng, difficulty) {
			const { a, b, old, young, oldPrice, issue } = randomIssue(rng);
			const money = young * issue;
			const hint = formula(
				'Young shares: money needed / issue price',
				'Nominal value ≤ issue price < current price',
				'Ratio: old : young'
			);
			if (difficulty === 'easy')
				return {
					question: `A company with ${short(old)} shares needs ${euro(money)} and issues young shares at ${euro(issue)}. How many does it have to issue, and how many old shares does it take to buy one young one?`,
					fields: [
						numberField({
							id: 'young',
							label: 'Young shares',
							german: 'Junge Aktien',
							value: young,
							exact: true
						}),
						numberField({
							id: 'ratio',
							label: 'Old shares per young share, two decimals',
							german: 'Bezugsverhältnis',
							value: a / b,
							mistakes: [{ value: b / a, note: 'It is old shares to young shares.' }]
						})
					],
					hint,
					explanation: [
						`${short(money)} / ${short(issue)} = ${short(young)} young shares.`,
						`${short(old)} : ${short(young)} = ${a} : ${b}, so ${show(a / b)} old shares for each young one.`
					]
				};
			const nominal = pick(rng, [1, 2, 5]);
			if (difficulty === 'medium')
				return {
					question: `A company has ${short(old)} shares with a nominal value of ${euro(nominal)}, which trade at ${euro(oldPrice)}. It raises ${euro(money)} at an issue price of ${euro(issue)}. By how much do the subscribed capital and the capital reserve rise, and what is the lowest issue price that would be allowed?`,
					fields: [
						euroField({
							id: 'capital',
							label: 'Subscribed capital in €',
							german: 'Gezeichnetes Kapital',
							value: young * nominal,
							mistakes: [{ value: money, note: 'Only the nominal value goes there.' }]
						}),
						euroField({
							id: 'reserve',
							label: 'Capital reserve in €',
							german: 'Kapitalrücklage',
							value: young * (issue - nominal),
							mistakes: [{ value: money, note: 'Subtract the nominal value.' }]
						}),
						euroField({
							id: 'lowest',
							label: 'Lowest issue price in €',
							german: 'Untergrenze',
							value: nominal,
							exact: true
						})
					],
					hint,
					explanation: [
						`${short(money)} / ${short(issue)} = ${short(young)} young shares, each with ${euro(nominal)} of nominal value and ${euro(issue - nominal)} of premium.`,
						'Shares may not be issued below their nominal value (Verbot der Unterpariemission). Above the current price, nobody would buy them.'
					]
				};
			const fee = pick(rng, [0.02, 0.04, 0.05]);
			const net = Math.round(money * (1 - fee));
			return {
				question: `A company with ${short(old)} shares needs ${euro(net)} after the banks took ${percent(fee)} of the proceeds. The subscription ratio is ${a} : ${b}. At which price does it have to issue the young shares, and how much is paid to the banks?`,
				fields: [
					euroField({
						id: 'price',
						label: 'Issue price in €',
						german: 'Bezugskurs',
						value: issue,
						mistakes: [{ value: net / young, note: 'The fees have to be earned, too.' }]
					}),
					euroField({
						id: 'fee',
						label: 'Fees in €',
						german: 'Emissionskosten',
						value: money * fee,
						mistakes: [{ value: net * fee, note: 'They are a part of the gross proceeds.' }]
					})
				],
				hint,
				explanation: [
					`${short(old)} · ${b} / ${a} = ${short(young)} young shares.`,
					`Gross proceeds: ${short(net)} / ${short(1 - fee)} = ${euro(money)}, which is ${euro(issue)} per share. Fees: ${euro(money * fee)}.`
				]
			};
		},

		right(rng, difficulty) {
			const { a, b, old, young, oldPrice, issue, mixed, right } = randomIssue(rng);
			const steps = [
				`M = (${a} · ${oldPrice} + ${b} · ${issue}) / ${a + b} = ${euro(mixed)}.`,
				`The right is worth what an old share loses: ${oldPrice} − ${show(mixed)} = ${euro(right)}.`
			];
			const mixedField = euroField({
				id: 'mixed',
				label: 'Mixed price in €',
				german: 'Mischkurs',
				value: mixed,
				mistakes: [
					{ value: (oldPrice + issue) / 2, note: 'Weight both prices with the number of shares.' },
					{ value: (b * oldPrice + a * issue) / (a + b), note: 'You swapped old and young shares.' }
				]
			});
			const rightField = euroField({
				id: 'right',
				label: 'Subscription right in €',
				german: 'Bezugsrecht',
				value: right,
				scale: right * 4,
				mistakes: [
					{ value: oldPrice - issue, note: 'That is the discount of a young share.' },
					{
						value: mixed - issue,
						note: 'That is the gain of a young share. It takes several rights to buy one.'
					},
					{ value: (oldPrice - issue) / (a / b), note: 'Divide by the ratio plus 1.' }
				]
			});
			if (difficulty === 'easy')
				return {
					question: `Shares trade at ${euro(oldPrice)}. Young ones are issued at ${euro(issue)}, in a ratio of ${a} : ${b}. What is the price after the capital increase in theory, and what is a subscription right worth?`,
					fields: [mixedField, rightField],
					hint: rightHint,
					explanation: steps
				};
			if (difficulty === 'medium')
				return {
					question: `A company with ${short(old)} shares at ${euro(oldPrice)} raises ${euro(young * issue)} with young shares at ${euro(issue)}. What is the price afterwards in theory, what is a subscription right worth, and how much is the whole company worth then?`,
					fields: [
						mixedField,
						rightField,
						euroField({
							id: 'company',
							label: 'Value of all shares in €',
							german: 'Marktkapitalisierung',
							value: old * oldPrice + young * issue,
							mistakes: [
								{ value: (old + young) * oldPrice, note: 'The price falls to the mixed price.' }
							]
						})
					],
					hint: rightHint,
					explanation: [
						`${short(young * issue)} / ${issue} = ${short(young)} young shares, so the ratio is ${a} : ${b}.`,
						...steps,
						`The company is worth as much more as it receives: ${euro(old * oldPrice + young * issue)}.`
					]
				};
			return {
				question: `Before a capital increase with the ratio ${a} : ${b}, a share costs ${euro(oldPrice)}. The subscription right is worth ${euro(right)} in theory. What was the issue price of the young shares, and which price is expected afterwards?`,
				fields: [
					euroField({
						id: 'issue',
						label: 'Issue price in €',
						german: 'Bezugskurs',
						value: issue,
						mistakes: [
							{ value: oldPrice - right, note: 'That is the mixed price.' },
							{ value: oldPrice - (right * a) / b, note: 'Multiply by the ratio plus 1.' }
						]
					}),
					mixedField
				],
				hint: rightHint,
				explanation: [
					`K_{young} = ${oldPrice} − ${show(right)} · (${a} / ${b} + 1) = ${euro(issue)}.`,
					`M = ${oldPrice} − ${show(right)} = ${euro(mixed)}.`
				]
			};
		},

		wealth(rng, difficulty) {
			const { a, b, old, young, oldPrice, issue, mixed, right } = randomIssue(rng);
			const own = a * int(rng, 6, 48);
			const canBuy = (own / a) * b;
			const start = `You own ${own} shares at ${euro(oldPrice)}. The company issues young ones at ${euro(issue)} in a ratio of ${a} : ${b}.`;
			const base = [`Mixed price: ${euro(mixed)}, subscription right: ${euro(right)}.`];
			if (difficulty === 'easy')
				return {
					question: `${start} You sell all your subscription rights at their theoretical value. How much do you get, and what are your shares worth afterwards?`,
					fields: [
						euroField({
							id: 'rights',
							label: 'For the rights in €',
							german: 'Bezugsrechtserlös',
							value: own * right,
							scale: own * right * 4,
							mistakes: [{ value: canBuy * right, note: 'Every old share comes with one right.' }]
						}),
						euroField({
							id: 'shares',
							label: 'Your shares in €',
							german: 'Depotwert',
							value: own * mixed,
							mistakes: [{ value: own * oldPrice, note: 'The price falls to the mixed price.' }]
						})
					],
					hint: rightHint,
					explanation: [
						...base,
						`${own} · ${show(right)} = ${euro(own * right)}, and ${own} · ${show(mixed)} = ${euro(own * mixed)}.`,
						`Together, you still have ${euro(own * oldPrice)}.`
					]
				};
			if (difficulty === 'medium')
				return {
					question: `${start} You use all your rights. How many young shares do you buy, how much do you pay, and what are all your shares worth afterwards in theory?`,
					fields: [
						numberField({
							id: 'count',
							label: 'Young shares',
							german: 'Junge Aktien',
							value: canBuy,
							exact: true,
							mistakes: [{ value: own, note: `It takes ${a} rights for ${b}.` }]
						}),
						euroField({
							id: 'paid',
							label: 'You pay, in €',
							german: 'Kaufpreis',
							value: canBuy * issue
						}),
						euroField({
							id: 'value',
							label: 'All shares in €',
							german: 'Depotwert',
							value: (own + canBuy) * mixed,
							mistakes: [
								{ value: (own + canBuy) * oldPrice, note: 'The price falls to the mixed price.' }
							]
						})
					],
					hint: rightHint,
					explanation: [
						...base,
						`${own} / ${a} · ${b} = ${canBuy} young shares for ${euro(canBuy * issue)}.`,
						`${own + canBuy} · ${show(mixed)} = ${euro((own + canBuy) * mixed)}, which is exactly the old value plus the payment.`
					]
				};
			const before = own / old;
			const after = own / (old + young);
			return {
				question: `${start} It had ${short(old)} shares before. The subscription right is excluded, and other investors buy all young shares. How much money do you lose in theory, and to which share of the votes do you fall?`,
				fields: [
					euroField({
						id: 'loss',
						label: 'Loss in €',
						german: 'Vermögensverlust',
						value: own * right,
						scale: own * right * 4,
						mistakes: [
							{ value: own * (oldPrice - issue), note: 'The price only falls to the mixed price.' }
						]
					}),
					rateField({
						id: 'votes',
						label: 'Share of the votes in %, three decimals',
						german: 'Stimmrechtsanteil',
						value: after,
						decimals: 4,
						mistakes: [{ value: before, note: 'That is before the capital increase.' }]
					})
				],
				hint: rightHint,
				explanation: [
					...base,
					`Without the right, nobody pays you for the lower price: ${own} · ${show(right)} = ${euro(own * right)}.`,
					`Votes: ${own} / ${short(old + young)} = ${percent(after)}, before ${percent(before)}. The subscription right protects from both kinds of dilution (Verwässerung).`
				]
			};
		},

		machines(rng, difficulty) {
			const life = pick(rng, difficulty === 'easy' ? [3, 4] : [3, 4, 6]);
			const start = int(rng, 7, 19);
			const price = life * int(rng, 3, 24) * 100;
			const years = { easy: 2, medium: 3, hard: 5 }[difficulty];
			const plan = simulateMachines(start, price, life, years);
			return {
				question: `A laundry starts with ${start} new machines for ${euro(price)} each, which last ${life} years and are written off evenly. At the end of each year, the depreciation is earned and used to buy as many new machines as possible; money left over is saved. Machines that are ${life} years old then drop out. Fill in the plan.`,
				tables: [
					{
						head: ['Year', 'Machines', 'Depreciation', 'Bought', 'Drop out', 'Left over'],
						rows: plan.map((row) => [
							String(row.year),
							row.year === 1
								? String(start)
								: numberField({
										id: `machines-${row.year}`,
										label: `Machines, year ${row.year}`,
										value: row.machines,
										exact: true
									}),
							euroField({
								id: `depreciation-${row.year}`,
								label: `Depreciation, year ${row.year}`,
								value: row.depreciation
							}),
							numberField({
								id: `bought-${row.year}`,
								label: `Bought, year ${row.year}`,
								value: row.bought,
								exact: true
							}),
							String(row.retired),
							euroField({
								id: `rest-${row.year}`,
								label: `Left over, year ${row.year}`,
								value: row.rest,
								scale: price
							})
						])
					}
				],
				hint: formula(
					'Depreciation: machines · price / years of use',
					'Next year: machines + bought − dropped out'
				),
				explanation: [
					`Each machine earns ${euro(price / life)} of depreciation per year.`,
					`Bought: (left over + depreciation) / ${short(price)}, rounded down.`,
					`The capacity grows without new money from outside (Kapazitätserweiterungseffekt). It falls again when the first ${start} machines drop out after year ${life}.`
				]
			};
		},

		capacity(rng, difficulty) {
			const life = int(rng, 4, 16);
			const factor = (2 * life) / (life + 1);
			const start = int(rng, 6, 48) * 5;
			const hint = formula('Factor: 2n / (n + 1)', 'Capital that is tied up: I_{0} · (n + 1) / 2n');
			if (difficulty === 'easy')
				return {
					question: `Machines last ${life} years, and all depreciation is invested in equal machines at once. By which factor does the capacity grow in the long run?`,
					fields: [
						numberField({
							id: 'factor',
							label: 'Factor, two decimals',
							german: 'Kapazitätserweiterungsfaktor',
							value: factor,
							mistakes: [
								{ value: (life + 1) / (2 * life), note: 'That is the reciprocal. Capacity grows.' },
								{ value: 2, note: 'It only gets close to 2 for very long times of use.' }
							]
						})
					],
					hint,
					explanation: [
						`2 · ${life} / ${life + 1} = ${show(factor)}. The longer the time of use, the closer it gets to 2.`
					]
				};
			const end = start * factor;
			if (difficulty === 'medium')
				return {
					question: `${start} machines last ${life} years each. All depreciation is invested in equal machines at once. How many machines are there in the long run, and by how many percent does the capacity grow?`,
					fields: [
						numberField({
							id: 'machines',
							label: 'Machines, one decimal',
							german: 'Langfristiger Bestand',
							value: end,
							decimals: 1
						}),
						rateField({
							id: 'growth',
							label: 'Growth in %',
							german: 'Kapazitätserweiterung',
							value: factor - 1,
							mistakes: [{ value: factor, note: 'That is the whole capacity. Subtract 100%.' }]
						})
					],
					hint,
					explanation: [
						`Factor: 2 · ${life} / ${life + 1} = ${short(factor)}.`,
						`${start} · ${short(factor)} = ${show(end, 1)} machines, ${percent(factor - 1, 2)} more.`
					]
				};
			const price = int(rng, 3, 28) * 500;
			const invested = start * price;
			const tied = (invested * (life + 1)) / (2 * life);
			return {
				question: `A company always keeps ${start} machines for ${euro(price)}, bought evenly over their ${life} years of use. How much money is tied up on average in the long run, and how much of the original ${euro(invested)} is released?`,
				fields: [
					euroField({
						id: 'tied',
						label: 'Tied up in €',
						german: 'Gebundenes Kapital',
						value: tied,
						mistakes: [
							{
								value: invested / 2,
								note: 'The machines are paid at the start of a year, so it is a bit more than half.'
							}
						]
					}),
					euroField({
						id: 'released',
						label: 'Released in €',
						german: 'Kapitalfreisetzung',
						value: invested - tied,
						mistakes: [{ value: tied, note: 'That is what is tied up.' }]
					})
				],
				hint,
				explanation: [
					`${short(invested)} · ${life + 1} / ${2 * life} = ${euro(tied)}.`,
					`${euro(invested - tied)} are free for other uses (Kapitalfreisetzungseffekt), without lowering the capacity.`
				]
			};
		},

		...quizGenerators<'reasons'>({
			reasons: {
				easy: [
					{
						text: 'What does the subscription right (Bezugsrecht) protect shareholders from?',
						correct: ['A smaller share of the votes', 'A loss from the lower price'],
						wrong: ['A lower dividend in bad years', 'Falling prices on the whole market'],
						why: 'Those who don’t want young shares can sell the right and are paid for the dilution (Verwässerung).'
					},
					{
						text: 'Why can depreciation finance something, although it is an expense?',
						answer: 'It isn’t paid out, but customers pay for it in the prices',
						wrong: [
							'The tax office pays it',
							'The seller of the machine pays it back',
							'It raises the subscribed capital'
						],
						why: 'The money comes in with the sales, and isn’t needed until the machine is replaced.'
					},
					{
						text: 'Between which values does the issue price of young shares usually lie?',
						answer: 'Nominal value and current price',
						wrong: [
							'Zero and nominal value',
							'Current price and twice of it',
							'Book value and market value of the company'
						],
						why: 'Below the nominal value, it isn’t allowed. Above the current price, investors would buy old shares instead.'
					}
				],
				medium: [
					{
						text: 'Which assumptions does the capacity effect (Kapazitätserweiterungseffekt) make?',
						correct: [
							'The depreciation is really earned with the sales',
							'The prices of machines don’t change',
							'Everything produced can be sold'
						],
						wrong: ['The company borrows money for the machines', 'Each machine lasts forever'],
						why: 'If demand or prices of machines change, the effect becomes smaller or disappears.'
					},
					{
						text: 'The issue price is lowered, and the company needs the same amount of money. What happens?',
						correct: ['More young shares have to be issued', 'The mixed price falls'],
						wrong: [
							'The subscription right becomes worthless',
							'The company is worth less after the issue'
						],
						why: 'The right even becomes more valuable. With it, the shareholders’ wealth doesn’t depend on the issue price.'
					},
					{
						text: 'What does conditional capital (bedingtes Kapital) prepare?',
						answer: 'Shares for owners of convertible bonds or options',
						wrong: [
							'Shares for all shareholders for free',
							'A lower nominal value of shares',
							'A dividend for the case of a profit'
						],
						why: 'It is a capital increase that is only carried out as far as rights to exchange or buy are used.'
					}
				],
				hard: [
					{
						text: 'A company makes no change in its total capacity over the life of all machines, but still has more machines. How?',
						answer: 'Yearly capacity grows, the total remaining lifetime doesn’t',
						wrong: [
							'The machines work faster',
							'Machines are never replaced',
							'The nominal value of the machines rises'
						],
						why: 'Periodenkapazität is what all machines can do in a year. Totalkapazität is all they can do until their end, and it only grows with new money.'
					},
					{
						text: 'When can shareholders decide to exclude the subscription right?',
						answer: 'With at least three quarters of the capital represented',
						wrong: [
							'With a simple majority of the board',
							'Only if all shareholders agree',
							'Never, it is always guaranteed'
						],
						why: 'It also takes a good reason, such as taking over another company with shares. For small issues close to the market price, it is easier.'
					},
					{
						text: 'What is true if the subscription right trades above its theoretical value?',
						correct: [
							'Selling the right and buying old shares is better than using it',
							'Investors expect more than the mixed price, or trade isn’t efficient'
						],
						wrong: ['The company gets more money', 'The issue price rises'],
						why: 'The proceeds are fixed by the issue price. A price that is too high would be corrected by arbitrage on a perfect market.'
					}
				]
			}
		})
	}
};
