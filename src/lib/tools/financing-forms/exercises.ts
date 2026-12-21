import { euro, euroField, percent, rateField, short, show } from '#lib/finance/numbers.js';
import { formula, type FinanceVisual } from '#lib/finance/visual.js';
import { int, pick, shuffle, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators, statements } from '#lib/trainer/quiz.js';

const effects = [
	'Asset swap',
	'Liability swap',
	'Longer balance sheet',
	'Shorter balance sheet'
] as const;
const forms = [
	'External equity financing',
	'External debt financing',
	'Internal equity financing',
	'Internal debt financing'
] as const;

type Kind = 'effects' | 'forms' | 'equity-debt' | 'capital-need' | 'internal' | 'debt' | 'credit';

export const financingFormsTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'financing-forms',
	kinds: {
		effects: 'Effect on the balance sheet',
		forms: 'Forms of financing',
		'equity-debt': 'Equity or debt?',
		'capital-need': 'Capital requirement',
		internal: 'Provisions and retained profits',
		debt: 'Debt ratios',
		credit: 'Loans and securities'
	},
	difficulties: {
		easy: 'Basic terms',
		medium: 'Applied to cases',
		hard: 'Side effects and combined cases'
	},
	targetSeconds: {
		effects: 25,
		forms: 25,
		'equity-debt': 40,
		'capital-need': 80,
		internal: 80,
		debt: 60,
		credit: 25
	},
	generators: {
		'equity-debt': statements('Is it typical of equity or of debt?', ['Equity', 'Debt'], {
			easy: [
				{
					text: 'It is paid back at a fixed date',
					answer: 'Debt',
					why: 'Debt (Fremdkapital) is lent for a limited time.'
				},
				{
					text: 'It is available without a time limit',
					answer: 'Equity',
					why: 'Equity (Eigenkapital) usually stays as long as the company exists.'
				},
				{
					text: 'The giver gets a fixed payment',
					answer: 'Debt',
					why: 'Interest doesn’t depend on the profit.'
				},
				{
					text: 'The giver gets a share of the profit',
					answer: 'Equity',
					why: 'Owners receive what is left, and nothing in bad years.'
				},
				{
					text: 'The giver owns a part of the company',
					answer: 'Equity',
					why: 'Creditors are not owners.'
				},
				{
					text: 'The giver is a creditor',
					answer: 'Debt',
					why: 'The Gläubiger has a claim to repayment and interest.'
				}
			],
			medium: [
				{
					text: 'Its costs reduce the taxable profit',
					answer: 'Debt',
					why: 'Interest is an expense, dividends are paid from the taxed profit.'
				},
				{
					text: 'It takes losses first',
					answer: 'Equity',
					why: 'Equity is liable with everything that was paid in (Haftungsfunktion).'
				},
				{
					text: 'It usually comes with votes',
					answer: 'Equity',
					why: 'Ordinary shares give the right to vote at the general meeting.'
				},
				{
					text: 'It has to be served even in years with a loss',
					answer: 'Debt',
					why: 'Missing an interest payment can lead to insolvency.'
				},
				{
					text: 'In an insolvency, it is served last',
					answer: 'Equity',
					why: 'Owners only get what is left after all creditors were paid.'
				},
				{
					text: 'The bank often demands collateral for it',
					answer: 'Debt',
					why: 'Collateral (Sicherheiten) protects the claim of the creditor.'
				}
			],
			hard: [
				{
					text: 'More of it raises the credit rating',
					answer: 'Equity',
					why: 'It is a buffer for losses, so lenders take less risk.'
				},
				{
					text: 'More of it makes the return of the owners swing more strongly',
					answer: 'Debt',
					why: 'The fixed interest has to be paid in any case (leverage).'
				},
				{
					text: 'Pension provisions count as this',
					answer: 'Debt',
					why: 'They are obligations to the employees with an uncertain amount and date.'
				},
				{
					text: 'The capital reserve is part of it',
					answer: 'Equity',
					why: 'The Kapitalrücklage contains the premium that shareholders paid.'
				},
				{
					text: 'Retained profits are part of it',
					answer: 'Equity',
					why: 'They would belong to the owners if they were paid out.'
				},
				{
					text: 'Covenants belong to it',
					answer: 'Debt',
					why: 'They are promises in a loan contract, such as keeping a certain ratio.'
				}
			]
		}),

		'capital-need'(rng, difficulty) {
			const perDay = {
				material: int(rng, 6, 34) * 100,
				wages: int(rng, 5, 28) * 100,
				overhead: int(rng, 3, 16) * 100
			};
			const [storage, production, sale, customers] = [
				int(rng, 6, 24),
				int(rng, 3, 13),
				int(rng, 4, 16),
				int(rng, 11, 42)
			];
			const supplier = int(rng, 5, 19);
			const fixedAssets = int(rng, 22, 180) * 5000;
			const cycle = storage + production + sale + customers;
			const perDaySum = perDay.material + perDay.wages + perDay.overhead;
			const hint = formula(
				'Current assets: payments per day · days they are tied up',
				'Whole need: fixed assets + current assets'
			);
			const table = {
				head: ['', 'Days'],
				rows: [
					['Storage of materials', String(storage)],
					['Production', String(production)],
					['Storage of products', String(sale)],
					['Customers pay after', String(customers)],
					...(difficulty === 'easy' ? [] : [['Suppliers are paid after', String(supplier)]])
				]
			};
			if (difficulty === 'easy')
				return {
					question: `A furniture maker spends ${euro(perDaySum)} per day, from the arrival of the materials on. How many days pass until the customers pay, and how much money is tied up in current assets?`,
					givenTables: [table],
					fields: [
						euroField({
							id: 'days',
							label: 'Days',
							german: 'Kapitalbindungsdauer',
							value: cycle,
							exact: true,
							unit: ''
						}),
						euroField({
							id: 'need',
							label: 'Capital for current assets in €',
							german: 'Umlaufkapitalbedarf',
							value: perDaySum * cycle
						})
					],
					hint,
					explanation: [
						`${storage} + ${production} + ${sale} + ${customers} = ${cycle} days.`,
						`${short(perDaySum)} · ${cycle} = ${euro(perDaySum * cycle)}.`
					]
				};
			const materialDays = cycle - supplier;
			const laterDays = cycle - storage;
			const material = perDay.material * materialDays;
			const later = (perDay.wages + perDay.overhead) * laterDays;
			const current = material + later;
			const isHard = difficulty === 'hard';
			const saved = int(rng, 3, 9);
			return {
				question: `A furniture maker spends ${euro(perDay.material)} per day on materials, and ${euro(perDay.wages + perDay.overhead)} on wages and overhead, which are only paid from the start of production on. Fixed assets cost ${euro(fixedAssets)}. How high is the capital requirement?${isHard ? ` How much does it fall if customers pay ${saved} days earlier?` : ''}`,
				givenTables: [table],
				fields: [
					euroField({
						id: 'current',
						label: 'For current assets in €',
						german: 'Umlaufkapitalbedarf',
						value: current,
						mistakes: [
							{
								value: perDay.material * cycle + later,
								note: 'Suppliers are paid later, which shortens the time for materials.'
							},
							{
								value: perDaySum * cycle,
								note: 'Materials and wages are tied up for different times.'
							},
							{
								value: material + (perDay.wages + perDay.overhead) * cycle,
								note: 'Wages are only paid from the start of production on.'
							}
						]
					}),
					euroField({
						id: 'total',
						label: 'In total in €',
						german: 'Gesamtkapitalbedarf',
						value: fixedAssets + current
					}),
					...(isHard
						? [
								euroField({
									id: 'saved',
									label: 'Reduction in €',
									german: 'Verringerung',
									value: perDaySum * saved
								})
							]
						: [])
				],
				hint,
				explanation: [
					`Materials: ${cycle} − ${supplier} = ${materialDays} days, ${euro(material)}.`,
					`Wages and overhead: ${cycle} − ${storage} = ${laterDays} days, ${euro(later)}.`,
					`Current assets: ${euro(current)}. With the fixed assets: ${euro(fixedAssets + current)}.`,
					...(isHard
						? [
								`Every day less frees all payments of a day: ${saved} · ${short(perDaySum)} = ${euro(perDaySum * saved)}.`
							]
						: [])
				]
			};
		},

		internal(rng, difficulty) {
			const profit = int(rng, 14, 92) * 10_000;
			const tax = pick(rng, [0.25, 0.28, 0.32, 0.35]);
			const payout = pick(rng, [0.3, 0.4, 0.6, 0.7]);
			const retained = profit * (1 - tax) * (1 - payout);
			const hint = formula(
				'Retained: profit · (1 − s) · (1 − payout ratio)',
				'A provision of ΔR reduces the profit: it saves ΔR · s of taxes'
			);
			if (difficulty === 'easy')
				return {
					question: `A company makes a profit of ${euro(profit)} before taxes. The tax rate is ${percent(tax)}, and ${percent(payout)} of the profit after taxes are paid out. How much can it finance from retained profits?`,
					fields: [
						euroField({
							id: 'retained',
							label: 'Retained profit in €',
							german: 'Offene Selbstfinanzierung',
							value: retained,
							mistakes: [
								{ value: profit * (1 - tax) * payout, note: 'That is what is paid out.' },
								{ value: profit * (1 - payout), note: 'Profits are taxed first.' },
								{ value: profit * (1 - tax), note: 'A part of it is paid out.' }
							]
						})
					],
					hint,
					explanation: [
						`After taxes: ${euro(profit * (1 - tax))}. ${percent(1 - payout)} of it stay in the company: ${euro(retained)}.`
					]
				};
			const provision = int(rng, 2, 11) * 10_000;
			const without = retained;
			const withIt = provision + (profit - provision) * (1 - tax) * (1 - payout);
			if (difficulty === 'medium')
				return {
					question: `A company makes a profit of ${euro(profit)} before taxes and pays out all of it after taxes. The tax rate is ${percent(tax)}. Now it sets up a pension provision of ${euro(provision)}, which reduces the taxable profit. How much money stays in the company because of it, and how much of that are saved taxes?`,
					fields: [
						euroField({
							id: 'stays',
							label: 'Stays in the company in €',
							german: 'Finanzierungseffekt',
							value: provision,
							mistakes: [{ value: provision * (1 - tax), note: 'The saved taxes stay as well.' }]
						}),
						euroField({
							id: 'tax',
							label: 'Saved taxes in €',
							german: 'Steuereffekt',
							value: provision * tax,
							mistakes: [{ value: provision * (1 - tax), note: 'Those are the lower dividends.' }]
						})
					],
					hint,
					explanation: [
						`The provision is an expense, but no payment yet. So ${euro(provision)} stay in the company until the pensions are paid.`,
						`${euro(provision * tax)} of them would have gone to the tax office, ${euro(provision * (1 - tax))} to the shareholders.`
					]
				};
			return {
				question: `A company makes a profit of ${euro(profit)} before taxes and provisions. The tax rate is ${percent(tax)}, and ${percent(payout)} of the profit after taxes are paid out. How much money stays in the company without a provision, how much with a tax-deductible one of ${euro(provision)}, and how high is its effect?`,
				fields: [
					euroField({ id: 'without', label: 'Without provision in €', value: without }),
					euroField({
						id: 'with',
						label: 'With provision in €',
						value: withIt,
						mistakes: [
							{ value: withIt - provision, note: 'The provision itself stays in the company, too.' }
						]
					}),
					euroField({
						id: 'effect',
						label: 'Effect in €',
						german: 'Finanzierungseffekt',
						value: withIt - without,
						scale: provision,
						mistakes: [
							{ value: provision, note: 'A part would have been retained anyway.' },
							{ value: provision * tax, note: 'Lower dividends are part of the effect.' }
						]
					})
				],
				hint,
				explanation: [
					`Without: ${short(profit)} · ${short(1 - tax)} · ${short(1 - payout)} = ${euro(without)}.`,
					`With: ${short(provision)} + ${short(profit - provision)} · ${short(1 - tax)} · ${short(1 - payout)} = ${euro(withIt)}.`,
					`The difference is ${euro(withIt - without)}. It is smaller than the provision, as a part of the profit would have stayed anyway.`
				]
			};
		},

		debt(rng, difficulty) {
			const equity = int(rng, 12, 88) * 10;
			const loans = int(rng, 14, 110) * 10;
			const provisions = int(rng, 3, 24) * 10;
			const debt = loans + provisions;
			const [capital, reserves] = [Math.round(equity * 0.4), equity - Math.round(equity * 0.4)];
			const hint = formula('Leverage: FK / EK', 'Debt ratio: FK / (EK + FK)');
			const givenTables = [
				{
					caption: 'Equity and liabilities in million €',
					head: ['Item', 'Million €'],
					rows: shuffle(rng, [
						['Subscribed capital', String(capital)],
						['Reserves', String(reserves)],
						['Provisions', String(provisions)],
						['Loans and bonds', String(loans)]
					])
				}
			];
			const leverage = rateField({
				id: 'leverage',
				label: 'Leverage in %',
				german: 'Verschuldungsgrad',
				value: debt / equity,
				mistakes: [
					{ value: loans / equity, note: 'Provisions are debt, too.' },
					{
						value: debt / (debt + equity),
						note: 'That is the debt ratio. Divide by the equity only.'
					},
					{ value: equity / debt, note: 'It is the other way round.' }
				]
			});
			const ratio = rateField({
				id: 'ratio',
				label: 'Debt ratio in %',
				german: 'Fremdkapitalquote',
				value: debt / (debt + equity),
				mistakes: [{ value: debt / equity, note: 'That is the leverage. Divide by all capital.' }]
			});
			const explanation = [
				`Equity: ${capital} + ${reserves} = ${equity}. Debt: ${loans} + ${provisions} = ${debt}, as provisions are uncertain obligations.`,
				`Leverage: ${debt} / ${equity} = ${percent(debt / equity, 2)}. Debt ratio: ${debt} / ${debt + equity} = ${percent(debt / (debt + equity), 2)}.`
			];
			if (difficulty === 'easy')
				return {
					question: 'How high is the leverage of this company?',
					givenTables,
					fields: [leverage],
					hint,
					explanation: [explanation[0], explanation[1].split('. Debt ratio')[0] + '.']
				};
			if (difficulty === 'medium')
				return {
					question: 'How high are the leverage and the debt ratio of this company?',
					givenTables,
					fields: [leverage, ratio],
					hint,
					explanation
				};
			const target = Math.floor((debt / equity) * 10) / 10 - pick(rng, [0.1, 0.2]);
			const goal = Math.max(0.1, Number(target.toFixed(1)));
			const fresh = debt / goal - equity;
			const swap = (debt - goal * equity) / (1 + goal);
			return {
				question: `The leverage of this company should fall to ${percent(goal)}. How much new equity does it take if the money is used for new machines, and how much if it is used to pay back debt?`,
				givenTables,
				fields: [
					euroField({
						id: 'fresh',
						label: 'For machines, in million €',
						german: 'Bilanzverlängerung',
						value: fresh,
						scale: equity,
						mistakes: [{ value: swap, note: 'That is if debt is paid back.' }]
					}),
					euroField({
						id: 'swap',
						label: 'To pay back debt, in million €',
						german: 'Passivtausch',
						value: swap,
						scale: equity,
						mistakes: [{ value: fresh, note: 'Here, the debt falls as well.' }]
					})
				],
				hint,
				explanation: [
					explanation[0],
					`Machines: ${debt} / (${equity} + x) = ${short(goal)}, so x = ${show(fresh)}.`,
					`Paying back debt: (${debt} − x) / (${equity} + x) = ${short(goal)}, so x = ${show(swap)}. It takes less, as it changes both sides of the ratio.`
				]
			};
		},

		...quizGenerators<'effects' | 'forms' | 'credit'>({
			effects: {
				easy: [
					...classify('What happens to the balance sheet?', effects, [
						{
							text: 'A bakery buys an oven with money from its bank account.',
							answer: 'Asset swap',
							why: 'Aktivtausch: one asset replaces another, the total stays the same.'
						},
						{
							text: 'A bakery takes out a loan, which is paid into its account.',
							answer: 'Longer balance sheet',
							why: 'Bilanzverlängerung: assets and debt rise by the same amount.'
						},
						{
							text: 'A bakery pays back a loan from its account.',
							answer: 'Shorter balance sheet',
							why: 'Bilanzverkürzung: assets and debt fall by the same amount.'
						},
						{
							text: 'A supplier’s bill is turned into a loan from the same supplier.',
							answer: 'Liability swap',
							why: 'Passivtausch: only the kind of debt changes.'
						}
					]),
					{
						text: 'Which events leave the balance sheet total unchanged?',
						correct: [
							'A customer pays an open bill',
							'A creditor becomes a shareholder with their claim'
						],
						wrong: ['New shares are sold for cash', 'A bond is paid back'],
						why: 'The first is an asset swap (Aktivtausch), the second a liability swap (Passivtausch).'
					}
				],
				medium: [
					...classify('What happens to the balance sheet?', effects, [
						{
							text: 'Goods are delivered, and the bill is due in 30 days.',
							answer: 'Longer balance sheet',
							why: 'The stock rises, and so do the liabilities to suppliers (Verbindlichkeiten).'
						},
						{
							text: 'A company sells an unused piece of land at its book value for cash.',
							answer: 'Asset swap',
							why: 'Cash replaces the land. That is also a form of financing, by moving assets (Vermögensumschichtung).'
						},
						{
							text: 'A bank swaps its loan for shares of the company.',
							answer: 'Liability swap',
							why: 'Debt becomes equity (debt-equity swap).'
						},
						{
							text: 'Last year’s dividend, already shown as a liability, is transferred.',
							answer: 'Shorter balance sheet',
							why: 'Cash and the liability both disappear.'
						}
					]),
					{
						text: 'New shares are sold for more than their nominal value. Which items change?',
						correct: ['Cash', 'Subscribed capital', 'Capital reserve'],
						wrong: ['Retained earnings', 'Provisions'],
						why: 'The nominal value goes to the subscribed capital (gezeichnetes Kapital), the premium (Agio) to the capital reserve (Kapitalrücklage).'
					}
				],
				hard: [
					...classify('What happens to the balance sheet?', effects, [
						{
							text: 'Capital reserves are turned into subscribed capital, and shareholders get bonus shares.',
							answer: 'Liability swap',
							why: 'A Kapitalerhöhung aus Gesellschaftsmitteln brings no new money.'
						},
						{
							text: 'Claims against customers are sold to a factoring company for the same amount.',
							answer: 'Asset swap',
							why: 'Claims become cash earlier.'
						},
						{
							text: 'A company buys back its own bonds on the market at the nominal value.',
							answer: 'Shorter balance sheet',
							why: 'Cash is used to end the debt.'
						},
						{
							text: 'An issue of young shares pays for a new factory.',
							answer: 'Longer balance sheet',
							why: 'Equity and assets grow, even though the cash is spent at once.'
						}
					]),
					{
						text: 'Which of these bring new money into the company?',
						correct: ['An initial public offering with young shares', 'A sale of claims to a bank'],
						wrong: [
							'A share split',
							'Shares sold by one investor to another',
							'Bonus shares from reserves'
						],
						why: 'Splits and bonus shares only divide the same equity into more parts. Trade between investors doesn’t involve the company.'
					}
				]
			},
			forms: {
				easy: [
					...classify('Which form of financing is it?', forms, [
						{
							text: 'A company sells new shares on the stock exchange.',
							answer: 'External equity financing',
							why: 'Beteiligungsfinanzierung: new or old owners bring money from outside.'
						},
						{
							text: 'A bank grants an investment loan.',
							answer: 'External debt financing',
							why: 'Kreditfinanzierung: the money comes from outside and has to be paid back.'
						},
						{
							text: 'Part of the yearly profit isn’t paid out.',
							answer: 'Internal equity financing',
							why: 'Selbstfinanzierung: the money was earned by the company itself and belongs to the owners.'
						},
						{
							text: 'A company sets aside money for the pensions of its staff.',
							answer: 'Internal debt financing',
							why: 'Rückstellungen are obligations, but the money stays in the company until they are due.'
						}
					]),
					{
						text: 'What makes financing internal (Innenfinanzierung)?',
						correct: [
							'The money comes from the company’s own business',
							'It doesn’t need a contract with a new investor'
						],
						wrong: ['It is always equity', 'It comes from the employees’ savings'],
						why: 'Sales bring in money that isn’t paid out at once. Provisions are an internal form of debt.'
					}
				],
				medium: [
					...classify('Which form of financing is it?', forms, [
						{
							text: 'A supplier lets the company pay two months later.',
							answer: 'External debt financing',
							why: 'A Lieferantenkredit is a loan, even without a bank. It is expensive if a discount is given up for it.'
						},
						{
							text: 'A venture capital fund takes a 20% stake in a start-up.',
							answer: 'External equity financing',
							why: 'The fund becomes an owner.'
						},
						{
							text: 'Expecting a lawsuit, a company reduces its profit by an estimated amount.',
							answer: 'Internal debt financing',
							why: 'A provision for legal costs lowers taxes and dividends now, and is paid later.'
						},
						{
							text: 'Assets are worth more than the balance sheet shows, so the profit looks smaller.',
							answer: 'Internal equity financing',
							why: 'Stille Selbstfinanzierung: hidden reserves (stille Reserven) avoid taxes and dividends for now.'
						}
					]),
					{
						text: 'What are the advantages of retained profits (offene Selbstfinanzierung)?',
						correct: [
							'No interest has to be paid',
							'No collateral is needed',
							'The shares of the owners stay the same'
						],
						wrong: ['The profits aren’t taxed', 'They are available in years with a loss, too'],
						why: 'Retained profits are taxed first, and there have to be profits. That makes them hard to plan.'
					}
				],
				hard: [
					...classify('Which form of financing is it?', forms, [
						{
							text: 'A company sells a bond that can later be exchanged for shares, and nobody has done so yet.',
							answer: 'External debt financing',
							why: 'Until the exchange, a Wandelanleihe is debt. Then it becomes equity.'
						},
						{
							text: 'A listed company sells further shares years after its first ones.',
							answer: 'External equity financing',
							why: 'A seasoned equity offering (SEO) is another capital increase.'
						},
						{
							text: 'A company writes off a machine faster than it loses value.',
							answer: 'Internal equity financing',
							why: 'The profit looks smaller than it is, which creates hidden reserves.'
						},
						{
							text: 'Profits are lowered by an obligation to dismantle a plant in 20 years.',
							answer: 'Internal debt financing',
							why: 'The provision stays in the company for a long time, so it has a large effect.'
						}
					]),
					{
						text: 'What is the usual order of the sources of equity in the life of a company?',
						answer: 'Founders, venture capital, IPO, SEO',
						wrong: [
							'IPO, founders, venture capital, SEO',
							'Venture capital, SEO, founders, IPO',
							'Founders, SEO, IPO, venture capital'
						],
						why: 'Own savings and friends come first, then professional investors. The initial public offering often lets them sell, and later capital increases are seasoned offerings.'
					},
					{
						text: 'What do venture capital funds typically do?',
						correct: [
							'Take part in several rounds of financing',
							'Give advice and contacts',
							'Aim to sell their shares after some years'
						],
						wrong: ['Demand fixed interest', 'Ask for collateral'],
						why: 'They accept a high risk, as few successes have to pay for many failures.'
					}
				]
			},
			credit: {
				easy: [
					{
						text: 'What is a covenant?',
						answer: 'A promise by the borrower in a loan contract',
						wrong: [
							'A guarantee by the state',
							'A fee for paying back early',
							'A loan from several banks'
						],
						why: 'For example, the debt ratio may not exceed a limit. If it is broken, the lender can demand better conditions or the money back.'
					},
					{
						text: 'Which are typical sources of short-term debt?',
						correct: ['Overdraft', 'Supplier credit', 'Commercial papers'],
						wrong: ['Bonds', 'Mortgage loans'],
						why: 'Kontokorrentkredit, Lieferantenkredit and commercial papers run for less than a year.'
					},
					{
						text: 'What does the bank look at to judge the risk of a loan?',
						answer: 'The creditworthiness of the borrower',
						wrong: [
							'The number of its shareholders',
							'The nominal value of its shares',
							'The age of its products'
						],
						why: 'The rating (Bonität) estimates how likely a default is. Lower ratings mean higher interest.'
					}
				],
				medium: [
					{
						text: 'What happens in a securitization (Verbriefung)?',
						answer: 'Claims are bundled and sold as securities',
						wrong: [
							'Shares are turned into loans',
							'Loans are insured by the state',
							'Bonds are printed on paper'
						],
						why: 'A bank sells loans to a special purpose vehicle, which pays for them by issuing asset-backed securities.'
					},
					{
						text: 'What does the selling bank gain from a securitization?',
						correct: ['Cash before the loans are paid back', 'Less credit risk'],
						wrong: [
							'Higher interest from its customers',
							'Votes in the companies of its customers'
						],
						why: 'Risk and claims move to investors. It can also mean that banks check their customers less carefully.'
					},
					{
						text: 'A long project is financed with short loans that have to be renewed. What is the main risk?',
						answer: 'They may not be renewed, or only at a higher rate',
						wrong: [
							'The project ends too early',
							'The loan can’t be paid back earlier',
							'The interest isn’t deductible from taxes'
						],
						why: 'That is why the term of the money should match the time it is needed (Fristenkongruenz).'
					}
				],
				hard: [
					{
						text: 'A securitization is split into tranches. Who bears the first losses?',
						answer: 'The owners of the junior tranche',
						wrong: [
							'The owners of the senior tranche',
							'All owners in equal parts',
							'The original borrowers'
						],
						why: 'Losses go from the bottom to the top. So the equity or junior tranche pays the highest return, and the senior tranche gets the best rating.'
					},
					{
						text: 'Why do lenders want covenants although they get interest?',
						correct: [
							'Owners could take more risk after the contract is signed',
							'They get a warning before the borrower fails to pay'
						],
						wrong: ['They want a share of the profit', 'They have to vote at the general meeting'],
						why: 'Owners profit from risky projects, while creditors only share the losses. Covenants limit this conflict of interest.'
					},
					{
						text: 'A company gives up 2% discount to pay its supplier 20 days later. Which yearly rate is that, roughly?',
						answer: 'More than 35%',
						wrong: ['About 2%', 'About 7%', 'About 24%'],
						why: 'It pays 2 more for using 98 for 20 days: 2 / 98 · 360 / 20 ≈ 37%. So the discount (Skonto) is almost always worth a short bank loan.'
					}
				]
			}
		})
	}
};
