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
import { quizGenerators } from '#lib/trainer/quiz.js';
import { auctionPrices, fillMarketOrder, volumesAt, type Order } from './order-book';

/**
 * Preference shares get their dividend first, then ordinary shares up to the same amount per share,
 * and the rest is split evenly. `extra` is what preference shares get on top in any case.
 */
export function splitDividend(
	profit: number,
	preference: number,
	ordinary: number,
	minimum: number,
	extra: number
) {
	const first = Math.min(profit, preference * minimum);
	const rest = profit - first;
	// Everybody gets the same, apart from the extra.
	const even = (profit - preference * extra) / (preference + ordinary);
	if (even + extra >= minimum) return { preference: even + extra, ordinary: even };
	return { preference: first / preference, ordinary: rest / ordinary };
}

type Kind = 'dividend' | 'preference' | 'split' | 'value' | 'ipo' | 'auction' | 'spread' | 'shares';

export const stockTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'stock-trainer',
	kinds: {
		dividend: 'Dividends and returns',
		preference: 'Preference shares',
		split: 'Nominal value and splits',
		value: 'Book value and market value',
		ipo: 'Going public',
		auction: 'Auction price',
		spread: 'Order book and spread',
		shares: 'Rights and kinds of shares'
	},
	difficulties: {
		easy: 'One step',
		medium: 'Several steps',
		hard: 'Special cases and unknown values'
	},
	targetSeconds: {
		dividend: 60,
		preference: 80,
		split: 55,
		value: 60,
		ipo: 80,
		auction: 90,
		spread: 60,
		shares: 25
	},
	generators: {
		dividend(rng, difficulty) {
			const buy = int(rng, 18, 140) + pick(rng, [0, 0.4, 0.6, 0.8]);
			const dividend = step(rng, 0.35, 3.65, 0.15);
			const sell = Number((buy * (1 + int(rng, -14, 24) / 100)).toFixed(1));
			const hint = formula(
				'Dividend yield: D / price',
				'Return: (P_{1} − P_{0} + D) / P_{0}',
				'Real return: (1 + r) / (1 + inflation) − 1'
			);
			const total = (sell - buy + dividend) / buy;
			if (difficulty === 'easy') {
				const shares = int(rng, 6, 48) * 250_000;
				const profit = Math.round((shares * dividend) / 1000) * 1000;
				const perShare = profit / shares;
				return {
					question: `A company with ${short(shares)} shares pays out ${euro(profit)}. A share costs ${euro(buy)}. What are the dividend per share and the dividend yield?`,
					fields: [
						euroField({
							id: 'dividend',
							label: 'Dividend per share in €',
							german: 'Dividende je Aktie',
							value: perShare
						}),
						rateField({
							id: 'yield',
							label: 'Dividend yield in %',
							german: 'Dividendenrendite',
							value: perShare / buy,
							mistakes: [{ value: buy / perShare / 100, note: 'Divide the dividend by the price.' }]
						})
					],
					hint,
					explanation: [
						`${short(profit)} / ${short(shares)} = ${euro(perShare)} per share.`,
						`${show(perShare)} / ${show(buy)} = ${percent(perShare / buy, 2)}. The yield refers to the current price, not to the nominal value.`
					]
				};
			}
			const returnField = rateField({
				id: 'return',
				label: 'Return in %',
				german: 'Gesamtrendite',
				value: total,
				scale: 5,
				mistakes: [
					{ value: (sell - buy) / buy, note: 'The dividend is part of the return.' },
					{
						value: (sell - buy + dividend) / sell,
						note: 'The return refers to the price you paid.'
					}
				]
			});
			const steps = `(${show(sell)} − ${show(buy)} + ${show(dividend)}) / ${show(buy)} = ${percent(total, 2)}.`;
			if (difficulty === 'medium')
				return {
					question: `You buy a share for ${euro(buy)}. After a year, it pays a dividend of ${euro(dividend)}, and you sell it for ${euro(sell)}. What is your return, and how much of it comes from the price?`,
					fields: [
						returnField,
						rateField({
							id: 'price',
							label: 'Return from the price in %',
							german: 'Kursrendite',
							value: (sell - buy) / buy,
							scale: 5,
							mistakes: [{ value: dividend / buy, note: 'That is the part from the dividend.' }]
						})
					],
					hint,
					explanation: [
						steps,
						`The price gives ${percent((sell - buy) / buy, 2)}, the dividend ${percent(dividend / buy, 2)}.`
					]
				};
			const inflation = step(rng, 0.012, 0.072, 0.004);
			const before = int(rng, 101, 124);
			const index = Number((before * (1 + inflation)).toFixed(1));
			const real = (1 + total) / (index / before) - 1;
			return {
				question: `You buy a share for ${euro(buy)}. After a year, it pays a dividend of ${euro(dividend)}, and you sell it for ${euro(sell)}. The consumer price index rises from ${before} to ${show(index, 1)}. What are your nominal and your real return?`,
				fields: [
					returnField,
					rateField({
						id: 'real',
						label: 'Real return in %',
						german: 'Reale Rendite',
						value: real,
						scale: 5,
						mistakes: [
							{
								value: total - (index / before - 1),
								note: 'Subtracting is only an approximation. Divide the factors.'
							},
							{
								value: (1 + total) * (index / before) - 1,
								note: 'Inflation makes the real return smaller.'
							}
						]
					})
				],
				hint,
				explanation: [
					steps,
					`Inflation: ${show(index, 1)} / ${before} − 1 = ${percent(index / before - 1, 2)}.`,
					`Real: ${short(1 + total, 5)} / ${short(index / before, 5)} − 1 = ${percent(real, 2)}.`
				]
			};
		},

		preference(rng, difficulty) {
			const preference = int(rng, 4, 20) * 10_000;
			const ordinary = preference * int(rng, 2, 4) + int(rng, 1, 9) * 10_000;
			const minimum = step(rng, 0.6, 1.8, 0.2);
			const extra = difficulty === 'hard' ? pick(rng, [0.05, 0.08, 0.15]) : 0;
			const level = {
				easy: pick(rng, [0.5, 0.75]),
				medium: pick(rng, [0.4, 0.6, 0.8, 1.6]),
				hard: pick(rng, [1.4, 1.7, 2.2])
			}[difficulty];
			// On easy, ordinary shares get nothing.
			const profit =
				difficulty === 'easy'
					? Math.round((preference * minimum * level) / 1000) * 1000
					: Math.round(((preference + ordinary) * minimum * level + preference * extra) / 1000) *
						1000;
			const split = splitDividend(profit, preference, ordinary, minimum, extra);
			const isEven =
				split.ordinary > 0 && Math.abs(split.preference - split.ordinary - extra) < 1e-9;
			const rule =
				difficulty === 'hard'
					? `Preference shares get at least ${euro(minimum)}, and always ${euro(extra)} more than ordinary shares.`
					: `Preference shares get ${euro(minimum)} first. Then ordinary shares get up to the same, and the rest is split evenly over all shares.`;
			return {
				question: `A company pays out ${euro(profit)} for ${short(preference)} preference shares and ${short(ordinary)} ordinary shares. ${rule} How much does each share get?`,
				fields: [
					euroField({
						id: 'preference',
						label: 'Per preference share in €',
						german: 'Vorzugsaktie',
						value: split.preference,
						mistakes: [
							{
								value: profit / (preference + ordinary),
								note: 'That is an even split of everything. Preference shares come first.'
							},
							{
								value: minimum,
								note: isEven
									? 'There is more left for everybody.'
									: 'There isn’t enough money for that.'
							}
						]
					}),
					euroField({
						id: 'ordinary',
						label: 'Per ordinary share in €',
						german: 'Stammaktie',
						value: split.ordinary,
						scale: minimum,
						mistakes: [
							{
								value: profit / (preference + ordinary),
								note: 'That is an even split of everything. Preference shares come first.'
							}
						]
					})
				],
				hint: formula(
					'1. Preference shares',
					'2. Ordinary shares, up to the same amount',
					'3. The rest evenly'
				),
				explanation: [
					`The preference shares need ${short(preference)} · ${show(minimum)} = ${euro(preference * minimum)}.`,
					split.ordinary === 0
						? `There are only ${euro(profit)}, so ordinary shares get nothing, and preference shares ${euro(split.preference)} each. The rest may have to be paid later (kumulative Vorzugsaktien).`
						: isEven
							? extra
								? `Everybody gets the same after the extra of ${euro(preference * extra)}: (${short(profit)} − ${short(preference * extra)}) / ${short(preference + ordinary)} = ${euro(split.ordinary)}, and preference shares ${euro(split.preference)}.`
								: `It is enough for everybody to get ${euro(minimum)}, so all shares get the same: ${short(profit)} / ${short(preference + ordinary)} = ${euro(split.ordinary)}.`
							: `${euro(profit - preference * minimum)} are left for the ordinary shares: ${euro(split.ordinary)} each. That is less than ${euro(minimum)}, so nothing is split evenly.`
				]
			};
		},

		split(rng, difficulty) {
			const shares = int(rng, 3, 38) * 200_000;
			const nominal = pick(rng, [2, 3, 4, 6]);
			const price = int(rng, 90, 640);
			const hint = formula(
				'Subscribed capital: number of shares · nominal value',
				'At least €1 per share'
			);
			if (difficulty === 'easy')
				return {
					question: `A company has a subscribed capital of ${euro(shares * nominal)}, split into ${short(shares)} shares. What is the nominal value of a share, and how many shares could there be at most with the same capital?`,
					fields: [
						euroField({
							id: 'nominal',
							label: 'Nominal value in €',
							german: 'Nennwert',
							value: nominal
						}),
						numberField({
							id: 'most',
							label: 'Highest number of shares',
							german: 'Maximale Aktienzahl',
							value: shares * nominal,
							exact: true,
							mistakes: [{ value: shares, note: 'That is the current number.' }]
						})
					],
					hint,
					explanation: [
						`${short(shares * nominal)} / ${short(shares)} = ${euro(nominal)}.`,
						`A share has to stand for at least €1 of the subscribed capital, so there can be ${short(shares * nominal)}.`
					]
				};
			const factor = pick(rng, [2, 3, 4, 6, 8]);
			const own = int(rng, 7, 48);
			const fields = [
				numberField({
					id: 'shares',
					label: 'Your shares after the split',
					value: own * factor,
					exact: true,
					mistakes: [{ value: own, note: 'Each share becomes several.' }]
				}),
				euroField({
					id: 'price',
					label: 'Price per share in €',
					german: 'Rechnerischer Kurs',
					value: price / factor,
					mistakes: [
						{
							value: price,
							note: 'The value of the company doesn’t change, so each share is worth less.'
						}
					]
				})
			];
			const steps = [
				`${own} · ${factor} = ${own * factor} shares, each worth ${short(price)} / ${factor} = ${euro(price / factor)}.`,
				`Your shares are still worth ${euro(own * price)}. A split only makes the price look cheaper and trading easier.`
			];
			if (difficulty === 'medium')
				return {
					question: `You own ${own} shares at ${euro(price)}. The company splits them 1:${factor}, so ${factor} new shares replace each old one. How many do you own now, and what is each worth?`,
					fields,
					hint,
					explanation: steps
				};
			const premium = Math.round(nominal * int(rng, 5, 14));
			const reserve = shares * premium;
			return {
				question: `A company sold ${short(shares)} shares with a nominal value of ${euro(nominal)} for ${euro(nominal + premium)} each. Later, it splits them 1:${nominal}. What are the nominal value after the split, and the subscribed capital and the capital reserve?`,
				fields: [
					euroField({
						id: 'nominal',
						label: 'Nominal value in €',
						german: 'Nennwert',
						value: 1,
						mistakes: [{ value: nominal, note: 'It is split, too.' }]
					}),
					euroField({
						id: 'capital',
						label: 'Subscribed capital in €',
						german: 'Gezeichnetes Kapital',
						value: shares * nominal,
						mistakes: [
							{ value: shares, note: 'There are more shares now.' },
							{
								value: shares * (nominal + premium),
								note: 'The premium goes to the capital reserve.'
							}
						]
					}),
					euroField({
						id: 'reserve',
						label: 'Capital reserve in €',
						german: 'Kapitalrücklage',
						value: reserve,
						mistakes: [
							{ value: shares * (nominal + premium), note: 'Only the premium goes there.' }
						]
					})
				],
				hint,
				explanation: [
					`The premium (Agio) of ${euro(premium)} per share goes to the capital reserve: ${euro(reserve)}.`,
					`Subscribed capital: ${short(shares)} · ${nominal} = ${euro(shares * nominal)}. A split doesn’t change it: ${short(shares * nominal)} shares of €1.`
				]
			};
		},

		value(rng, difficulty) {
			const shares = int(rng, 4, 62) * 50_000;
			const equity = shares * int(rng, 6, 28);
			const price = Math.round((equity / shares) * int(rng, 60, 380)) / 100;
			const cap = shares * price;
			const ratio = cap / equity;
			const hint = formula(
				'Market value: number of shares · price',
				'Price-to-book ratio: market value / book value'
			);
			if (difficulty === 'easy')
				return {
					question: `A company has ${short(shares)} shares at ${euro(price)} and an equity of ${euro(equity)} in its balance sheet. What are the market value and the price-to-book ratio?`,
					fields: [
						euroField({
							id: 'market',
							label: 'Market value in €',
							german: 'Marktkapitalisierung',
							value: cap
						}),
						numberField({
							id: 'ratio',
							label: 'Price-to-book ratio',
							german: 'Kurs-Buchwert-Verhältnis (KBV)',
							value: ratio,
							mistakes: [{ value: 1 / ratio, note: 'Divide the market value by the book value.' }]
						})
					],
					hint,
					explanation: [
						`${short(shares)} · ${show(price)} = ${euro(cap)}.`,
						`${euro(cap)} / ${euro(equity)} = ${show(ratio)}. ${ratio > 1 ? 'Investors pay more than the book value, as they expect profits, and as not everything of value is in the balance sheet.' : 'The market expects low profits, or doubts the values in the balance sheet.'}`
					]
				};
			const profit = Math.round((cap * step(rng, 0.03, 0.11, 0.01)) / 1000) * 1000;
			const pe = cap / profit;
			if (difficulty === 'medium')
				return {
					question: `A company has ${short(shares)} shares at ${euro(price)}, an equity of ${euro(equity)} and a yearly profit of ${euro(profit)}. What are the book value and the profit per share, and the price-earnings ratio?`,
					fields: [
						euroField({
							id: 'book',
							label: 'Book value per share in €',
							german: 'Buchwert je Aktie',
							value: equity / shares
						}),
						euroField({
							id: 'earnings',
							label: 'Profit per share in €',
							german: 'Gewinn je Aktie',
							value: profit / shares
						}),
						numberField({
							id: 'pe',
							label: 'Price-earnings ratio',
							german: 'Kurs-Gewinn-Verhältnis (KGV)',
							value: pe,
							scale: pe * 4,
							mistakes: [{ value: 1 / pe, note: 'Divide the price by the profit.' }]
						})
					],
					hint: formula('Price-earnings ratio: price / profit per share'),
					explanation: [
						`Book value: ${euro(equity / shares)}, profit: ${euro(profit / shares)} per share.`,
						`${show(price)} / ${show(profit / shares, 3)} = ${show(pe)}: investors pay ${show(pe)} years of profits.`
					]
				};
			const goal = pick(rng, [1.4, 1.8, 2.2, 2.6]);
			const target = (goal * equity) / shares;
			return {
				question: `A company has ${short(shares)} shares and an equity of ${euro(equity)}. Comparable companies have a price-to-book ratio of ${goal}. At which price per share would it be valued the same way, and how much of its market value isn’t in the balance sheet then?`,
				fields: [
					euroField({
						id: 'price',
						label: 'Price per share in €',
						german: 'Fairer Kurs',
						value: target,
						mistakes: [{ value: equity / shares / goal, note: 'Multiply the book value.' }]
					}),
					euroField({
						id: 'hidden',
						label: 'Market value above book value in €',
						german: 'Differenz zum Buchwert',
						value: (goal - 1) * equity,
						mistakes: [{ value: goal * equity, note: 'That is the whole market value.' }]
					})
				],
				hint,
				explanation: [
					`Book value per share: ${euro(equity / shares)}. Times ${goal}: ${euro(target)}.`,
					`${goal} · ${short(equity)} − ${short(equity)} = ${euro((goal - 1) * equity)}, such as brands, knowledge and expected profits.`
				]
			};
		},

		ipo(rng, difficulty) {
			const old = int(rng, 8, 60) * 50_000;
			const young = int(rng, 3, 14) * 50_000;
			const offered = int(rng, 1, 7) * 25_000;
			const price = int(rng, 14, 58);
			const nominal = 1;
			const company = young * price;
			const hint = formula(
				'Young shares bring money to the company',
				'Old shares bring money to their owners'
			);
			const start = `At its IPO, a company sells ${short(young)} young shares, and its founders sell ${short(offered)} of their ${short(old)} old ones, all at ${euro(price)}.`;
			const companyField = euroField({
				id: 'company',
				label: 'To the company in €',
				german: 'Zufluss an das Unternehmen',
				value: company,
				mistakes: [
					{
						value: (young + offered) * price,
						note: 'The money for the old shares goes to the founders.'
					}
				]
			});
			const foundersField = euroField({
				id: 'founders',
				label: 'To the founders in €',
				german: 'Zufluss an die Altaktionäre',
				value: offered * price
			});
			if (difficulty === 'easy')
				return {
					question: `${start} How much money goes to the company, and how much to the founders?`,
					fields: [companyField, foundersField],
					hint,
					explanation: [
						`Company: ${short(young)} · ${price} = ${euro(company)}.`,
						`Founders: ${short(offered)} · ${price} = ${euro(offered * price)}.`
					]
				};
			const total = old + young;
			if (difficulty === 'medium')
				return {
					question: `${start} The nominal value is ${euro(nominal)}. By how much do the subscribed capital and the capital reserve rise, and which share of all shares do new investors own?`,
					fields: [
						euroField({
							id: 'capital',
							label: 'Subscribed capital rises by, in €',
							german: 'Gezeichnetes Kapital',
							value: young * nominal,
							mistakes: [
								{ value: company, note: 'Only the nominal value goes there.' },
								{ value: young + offered, note: 'Old shares already exist.' }
							]
						}),
						euroField({
							id: 'reserve',
							label: 'Capital reserve rises by, in €',
							german: 'Kapitalrücklage',
							value: young * (price - nominal),
							mistakes: [{ value: company, note: 'Subtract the nominal value.' }]
						}),
						rateField({
							id: 'free',
							label: 'Share of new investors in %',
							german: 'Streubesitz',
							value: (young + offered) / total,
							mistakes: [
								{
									value: young / total,
									note: 'The old shares that were sold belong to new investors, too.'
								},
								{ value: (young + offered) / old, note: 'There are more shares now.' }
							]
						})
					],
					hint,
					explanation: [
						`Only young shares change the balance sheet: ${euro(young)} of nominal value and ${short(young)} · ${price - nominal} = ${euro(young * (price - nominal))} of premium.`,
						`(${short(young)} + ${short(offered)}) / ${short(total)} = ${percent((young + offered) / total, 2)}.`
					]
				};
			const green = Math.round((young + offered) * 0.12);
			const cost = step(rng, 0.03, 0.07, 0.01);
			const first = Math.round(price * int(rng, 106, 132)) / 100;
			return {
				question: `${start} As demand is high, the banks also use their greenshoe option: ${short(green)} more old shares from the founders are sold. The company pays ${percent(cost)} of its proceeds to the banks. On the first day, the price is ${euro(first)}. How much does the company keep, how much do the founders get, and how much more would the company have earned at the price of the first day, before fees?`,
				fields: [
					euroField({
						id: 'company',
						label: 'Company after fees in €',
						german: 'Nettoerlös',
						value: company * (1 - cost),
						mistakes: [{ value: company, note: 'Subtract the fees.' }]
					}),
					euroField({
						id: 'founders',
						label: 'Founders in €',
						german: 'Altaktionäre',
						value: (offered + green) * price,
						mistakes: [
							{ value: offered * price, note: 'The greenshoe shares belong to them, too.' }
						]
					}),
					euroField({
						id: 'missed',
						label: 'Missed by the company in €',
						german: 'Underpricing',
						value: young * (first - price),
						mistakes: [
							{
								value: (young + offered + green) * (first - price),
								note: 'Only the young shares belong to the company.'
							}
						]
					})
				],
				hint,
				explanation: [
					`Company: ${short(young)} · ${price} · ${short(1 - cost)} = ${euro(company * (1 - cost))}.`,
					`Founders: (${short(offered)} + ${short(green)}) · ${price} = ${euro((offered + green) * price)}. The greenshoe comes from old shares.`,
					`Underpricing: ${short(young)} · (${show(first)} − ${price}) = ${euro(young * (first - price))}.`
				]
			};
		},

		auction(rng, difficulty) {
			const count = { easy: 3, medium: 4, hard: 5 }[difficulty];
			const middle = int(rng, 21, 88);
			const prices = Array.from({ length: 5 }, (_, index) => middle - 2 + index);
			let orders: Order[];
			let best: number[];
			do {
				const side = (name: Order['side']) =>
					Array.from({ length: count }, (_, index): Order => ({
						side: name,
						quantity: int(rng, 2, 19) * 10,
						...(index || difficulty === 'easy' ? { limit: pick(rng, prices) } : {})
					}));
				orders = [...side('buy'), ...side('sell')];
				best = auctionPrices(orders, prices);
			} while (best.length > 1 || volumesAt(orders, best[0]).traded === 0);
			const { demand, supply, traded, surplus } = volumesAt(orders, best[0]);
			const list = (side: Order['side']) =>
				orders
					.filter((order) => order.side === side)
					.toSorted(
						(a, b) =>
							((a.limit ?? (side === 'buy' ? 1e9 : 0)) - (b.limit ?? (side === 'buy' ? 1e9 : 0))) *
							(side === 'buy' ? -1 : 1)
					);
			const [buys, sells] = [list('buy'), list('sell')];
			const text = ({ limit }: Order) => (limit === undefined ? 'market' : String(limit));
			return {
				question: `At which price does the auction trade the most shares, and how many are that?${difficulty === 'hard' ? ' How many of the shares demanded or offered at this price are left over?' : ''} Possible prices are ${prices.join(', ')} €.`,
				givenTables: [
					{
						head: ['Buy', 'Limit', 'Sell', 'Limit'],
						rows: buys.map((buy, index) => [
							String(buy.quantity),
							text(buy),
							String(sells[index].quantity),
							text(sells[index])
						])
					}
				],
				fields: [
					euroField({
						id: 'price',
						label: 'Price in €',
						german: 'Einheitskurs',
						value: best[0],
						exact: true
					}),
					numberField({
						id: 'traded',
						label: 'Traded shares',
						german: 'Umsatz',
						value: traded,
						exact: true,
						mistakes: [
							{ value: Math.max(demand, supply), note: 'Only the smaller side can be served.' },
							{ value: demand + supply, note: 'Each traded share is bought and sold once.' }
						]
					}),
					...(difficulty === 'hard'
						? [
								numberField({
									id: 'left',
									label: 'Shares left over',
									german: 'Überhang',
									value: Math.abs(surplus),
									exact: true
								})
							]
						: [])
				],
				hint: formula(
					'Demand: market orders and limits at or above the price',
					'Supply: market orders and limits at or below the price'
				),
				explanation: [
					`Demand and supply: ${prices
						.map((price) => {
							const { demand, supply } = volumesAt(orders, price);
							return `${price} €: ${demand} and ${supply}`;
						})
						.join('; ')}.`,
					`At ${best[0]} €, the smaller side is the largest: ${traded} shares.`,
					...(difficulty === 'hard'
						? [
								surplus === 0
									? 'Both sides match exactly.'
									: `${Math.abs(surplus)} more shares are ${surplus > 0 ? 'demanded (Nachfrageüberhang)' : 'offered (Angebotsüberhang)'}.`
							]
						: [])
				]
			};
		},

		spread(rng, difficulty) {
			const middle = int(rng, 24, 180);
			const tick = pick(rng, [0.05, 0.1, 0.2]);
			const gap = int(rng, 1, 5);
			const bids = Array.from({ length: 3 }, (_, index) => ({
				price: Number((middle - index * tick).toFixed(2)),
				quantity: int(rng, 3, 24) * 10
			}));
			const asks = Array.from({ length: 3 }, (_, index) => ({
				price: Number((middle + (gap + index) * tick).toFixed(2)),
				quantity: int(rng, 3, 24) * 10
			}));
			const [bid, ask] = [bids[0].price, asks[0].price];
			const mid = (bid + ask) / 2;
			const relative = (ask - bid) / mid;
			const table = {
				head: ['Bid quantity', 'Bid in €', 'Ask in €', 'Ask quantity'],
				rows: bids.map((offer, index) => [
					String(offer.quantity),
					show(offer.price),
					show(asks[index].price),
					String(asks[index].quantity)
				])
			};
			const hint = formula(
				'Relative spread: (ask − bid) / ((ask + bid) / 2)',
				'Buyers pay the ask, sellers get the bid'
			);
			const spreadField = rateField({
				id: 'spread',
				label: 'Relative spread in %, three decimals',
				german: 'Relativer Bid-Ask-Spread',
				value: relative,
				decimals: 3,
				mistakes: [
					{ value: ask - bid, note: 'That is the absolute spread. Divide it by the mean of both.' }
				]
			});
			const steps = `(${show(ask)} − ${show(bid)}) / ${show(mid, 3)} = ${percent(relative, 3)}.`;
			if (difficulty === 'easy')
				return {
					question: 'How large is the spread, in euros and relative to the mean of both prices?',
					givenTables: [table],
					fields: [
						euroField({
							id: 'absolute',
							label: 'Absolute spread in €',
							german: 'Geld-Brief-Spanne',
							value: ask - bid
						}),
						spreadField
					],
					hint,
					explanation: [
						`Best bid ${show(bid)}, best ask ${show(ask)}: ${show(ask - bid)} €.`,
						`Relative: ${steps}`
					]
				};
			const isBuy = rng() < 0.5;
			const offers = isBuy ? asks : bids;
			const quantity =
				offers[0].quantity +
				int(rng, 1, Math.floor(offers[1].quantity / 10)) * 10 -
				(offers[1].quantity > 20 ? 5 : 0);
			const total = fillMarketOrder(offers, quantity);
			const orderText = `${isBuy ? 'buy' : 'sell'} ${quantity} shares with a market order`;
			const totalField = euroField({
				id: 'total',
				label: `${isBuy ? 'You pay' : 'You get'}, in €`,
				german: isBuy ? 'Kaufpreis' : 'Verkaufserlös',
				value: total,
				scale: total / 50,
				mistakes: [
					{
						value: quantity * offers[0].price,
						note: 'The best offer isn’t large enough for all shares.'
					},
					{
						value: fillMarketOrder(isBuy ? bids : asks, quantity),
						note: `You ${isBuy ? 'buy at the ask' : 'sell at the bid'}.`
					}
				]
			});
			const fill = `${offers[0].quantity} · ${show(offers[0].price)} + ${quantity - offers[0].quantity} · ${show(offers[1].price)} = ${euro(total)}.`;
			if (difficulty === 'medium')
				return {
					question: `You ${orderText}. How much money is that, and how large is the relative spread before?`,
					givenTables: [table],
					fields: [totalField, spreadField],
					hint,
					explanation: [fill, `Relative spread: ${steps}`]
				};
			return {
				question: `You ${orderText}. How much money is that, how large is the difference to the mean of bid and ask, and what is the best ${isBuy ? 'ask' : 'bid'} afterwards?`,
				givenTables: [table],
				fields: [
					totalField,
					euroField({
						id: 'cost',
						label: 'Trading cost in €',
						german: 'Implizite Transaktionskosten',
						value: Math.abs(total - quantity * mid),
						scale: total / 100,
						mistakes: [
							{
								value: (quantity * (ask - bid)) / 2,
								note: 'A part is traded at the second best price.'
							}
						]
					}),
					euroField({
						id: 'after',
						label: `Best ${isBuy ? 'ask' : 'bid'} afterwards in €`,
						german: isBuy ? 'Briefkurs' : 'Geldkurs',
						value:
							offers[1].quantity === quantity - offers[0].quantity
								? offers[2].price
								: offers[1].price,
						exact: true,
						decimals: 2
					})
				],
				hint,
				explanation: [
					fill,
					`At the mean of ${show(mid, 3)}, it would be ${euro(quantity * mid)}.`,
					'The larger an order compared to the offers, the more it moves the price. That is the price of a lack of liquidity.'
				]
			};
		},

		...quizGenerators<'shares'>({
			shares: {
				easy: [
					{
						text: 'Which rights do owners of ordinary shares (Stammaktien) have?',
						correct: [
							'Vote at the general meeting',
							'Get a part of the dividend',
							'Buy young shares first'
						],
						wrong: ['Demand their money back from the company', 'Get a fixed interest'],
						why: 'Shares can only be sold to other investors. The right to buy young shares first is the Bezugsrecht.'
					},
					{
						text: 'What do preference shares (Vorzugsaktien) usually give up for a better dividend?',
						answer: 'The right to vote',
						wrong: [
							'The right to sell them',
							'The share of the assets in a liquidation',
							'The right to know the results'
						],
						why: 'If the preferred dividend isn’t paid for longer, the right to vote comes back.'
					},
					{
						text: 'What is a premium (Agio) at a share issue?',
						answer: 'The part of the price above the nominal value',
						wrong: [
							'The fee of the banks',
							'The dividend of the first year',
							'The profit on the first day of trading'
						],
						why: 'It goes to the capital reserve (Kapitalrücklage).'
					}
				],
				medium: [
					{
						text: 'What is true for no-par shares (Stückaktien)?',
						correct: [
							'Each one stands for the same part of the subscribed capital',
							'They can’t be issued for less than €1'
						],
						wrong: ['They have no owner', 'They never give a right to vote'],
						why: 'Subscribed capital divided by the number of shares is their calculated value, which has to be at least €1.'
					},
					{
						text: 'What is the difference between a market order and a limit order?',
						answer: 'Only the limit order sets the worst acceptable price',
						wrong: [
							'Only the market order is carried out on an exchange',
							'Only the limit order needs a buyer and a seller',
							'Only the market order can be cancelled'
						],
						why: 'A market order is carried out at any price, so it trades soon, but maybe at a bad price.'
					},
					{
						text: 'Investor A sells a share to investor B on the exchange. What does the company get?',
						answer: 'Nothing',
						wrong: ['The whole price', 'The difference to the issue price', 'A fee on the price'],
						why: 'That is the secondary market (Sekundärmarkt). The company only got money when the share was issued, on the primary market.'
					}
				],
				hard: [
					{
						text: 'Why can a stock with a high dividend yield still be a bad investment?',
						correct: [
							'The price may have fallen because profits are expected to fall',
							'Dividends aren’t guaranteed'
						],
						wrong: [
							'High dividends raise the debt of the company in any case',
							'Dividends are only paid to preference shares'
						],
						why: 'The yield refers to the last dividend and the current price. A low price often shows what investors expect.'
					},
					{
						text: 'A company pays a dividend of €2 per share. What should happen to the price on that day, other things being equal?',
						answer: 'It falls by about €2',
						wrong: ['It rises by about €2', 'It stays the same', 'It falls to the nominal value'],
						why: 'The money leaves the company. Buyers from then on don’t get this dividend any more (ex-Dividende).'
					},
					{
						text: 'What does the greenshoe option of an IPO do?',
						answer: 'It lets the banks sell more shares if demand is high',
						wrong: [
							'It guarantees a minimum price for the founders',
							'It lets investors give their shares back',
							'It protects the company against inflation'
						],
						why: 'The extra shares usually come from old shareholders. It also helps the banks to stabilize the price.'
					},
					{
						text: 'How is the price of an IPO found with bookbuilding?',
						answer: 'Investors place orders within a price range, then one price is set',
						wrong: [
							'The company sets a fixed price long before the first order',
							'Every investor pays the price of their own order',
							'The nominal value is used as the price'
						],
						why: 'The banks collect the orders in the order book (Bookbuilding-Verfahren). The price range is called Bookbuilding-Spanne or Zeichnungsspanne.'
					}
				]
			}
		})
	}
};
