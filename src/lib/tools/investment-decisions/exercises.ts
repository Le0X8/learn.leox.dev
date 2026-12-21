import { annuityFactor, cumulate, netPresentValue } from '#lib/finance/math.js';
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
import { int, pick, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { choice, multipleChoice } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { taxedYears } from './taxes';

export interface Project {
	name: string;
	price: number;
	value: number;
}

/** Best set of projects within a budget. Each one is carried out completely or not at all. */
export function bestProgram(projects: readonly Project[], budget: number): Project[] {
	let best: Project[] = [];
	const valueOf = (chosen: readonly Project[]) => chosen.reduce((sum, { value }) => sum + value, 0);
	for (let mask = 0; mask < 2 ** projects.length; mask++) {
		const chosen = projects.filter((_, index) => mask & (1 << index));
		if (chosen.reduce((sum, { price }) => sum + price, 0) > budget) continue;
		if (valueOf(chosen) > valueOf(best)) best = chosen;
	}
	return best;
}

function randomFlows(rng: Rng, price: number, rate: number, years: number, margin: number) {
	const even = (price / annuityFactor(rate, years)) * margin;
	return Array.from({ length: years }, () => Math.round((even * int(rng, 78, 122)) / 1000) * 10);
}

const uncertaintyMethods = [
	'Corrections',
	'Sensitivity analysis',
	'Scenario analysis',
	'Risk analysis'
] as const;

type Kind =
	'annuity' | 'target' | 'payback' | 'program' | 'taxes' | 'critical' | 'uncertainty' | 'reasons';

export const investmentDecisionsTrainer: TrainerDefinition<Kind, FinanceVisual> = {
	slug: 'investment-decisions',
	kinds: {
		annuity: 'Annuity method',
		target: 'Reach a target',
		payback: 'Dynamic payback time',
		program: 'Projects within a budget',
		taxes: 'Taxes',
		critical: 'Critical values',
		uncertainty: 'Methods for uncertainty',
		reasons: 'Reasons and decisions'
	},
	difficulties: {
		easy: 'One project',
		medium: 'Several projects or steps',
		hard: 'Side conditions and unknown values'
	},
	targetSeconds: {
		annuity: 90,
		target: 80,
		payback: 100,
		program: 75,
		taxes: 120,
		critical: 80,
		uncertainty: 30,
		reasons: 25
	},
	generators: {
		annuity(rng, difficulty) {
			const rate = step(rng, 0.03, 0.09, 0.01);
			const hint = formula('Equivalent annuity: C_{0} / RBF(i, n)', 'Worth it if it is positive');
			const years = int(rng, 3, 8);
			const value = int(rng, 11, 78) * 110;
			const annuity = value / annuityFactor(rate, years);
			if (difficulty === 'easy')
				return {
					question: `An investment over ${years} years has a net present value of ${euro(value)} at ${percent(rate)}. Which equal surplus could you take out at the end of each year instead?`,
					fields: [
						euroField({
							id: 'annuity',
							label: 'Surplus per year in €',
							german: 'Äquivalente Annuität',
							value: annuity,
							mistakes: [
								{ value: value / years, note: 'You forgot the interest.' },
								{ value: value * rate, note: 'That would be forever, not for the term only.' }
							]
						})
					],
					hint,
					explanation: [
						`${short(value)} / RBF(${percent(rate)}, ${years}) = ${short(value)} / ${show(annuityFactor(rate, years), 4)} = ${euro(annuity)}.`
					]
				};
			const price = int(rng, 9, 46) * 1000;
			const income =
				Math.round(((price / annuityFactor(rate, years)) * int(rng, 82, 128)) / 1000) * 10;
			const cost = price / annuityFactor(rate, years);
			if (difficulty === 'medium')
				return {
					question: `A machine costs ${euro(price)} and brings ${euro(income)} at the end of each of ${years} years. The discount rate is ${percent(rate)}. What does the machine cost per year with interest, and how high is the surplus per year?`,
					fields: [
						euroField({
							id: 'cost',
							label: 'Capital service per year in €',
							german: 'Kapitaldienst',
							value: cost,
							mistakes: [
								{ value: price / years, note: 'You forgot the interest.' },
								{
									value: price / years + (price / 2) * rate,
									note: 'That is the static method. Use the annuity factor.'
								}
							]
						}),
						euroField({
							id: 'surplus',
							label: 'Surplus per year in €',
							german: 'Äquivalente Annuität',
							value: income - cost,
							scale: income,
							mistakes: [
								{
									value: income * annuityFactor(rate, years) - price,
									note: 'That is the net present value.'
								}
							]
						})
					],
					hint,
					explanation: [
						`Capital service: ${short(price)} / ${show(annuityFactor(rate, years), 4)} = ${euro(cost)}.`,
						`Surplus: ${short(income)} − ${show(cost)} = ${euro(income - cost)}. ${income > cost ? 'The machine is worth it.' : 'The machine isn’t worth it.'}`
					]
				};
			const other = years + int(rng, 2, 4);
			const second = Math.round((value * int(rng, 112, 155)) / 1000) * 10;
			const otherAnnuity = second / annuityFactor(rate, other);
			return {
				question: `A runs ${years} years and has a net present value of ${euro(value)}, B runs ${other} years and has ${euro(second)}. The discount rate is ${percent(rate)}. Compare the annuities. Which one is better if both can be repeated again and again, and which one if they are only possible once?`,
				fields: [
					euroField({
						id: 'a',
						label: 'Annuity of A in €',
						german: 'Äquivalente Annuität',
						value: annuity
					}),
					euroField({
						id: 'b',
						label: 'Annuity of B in €',
						german: 'Äquivalente Annuität',
						value: otherAnnuity
					}),
					{
						id: 'repeated',
						label: 'Better if repeated',
						german: 'Investitionskette',
						format: choice(['A', 'B']),
						answer: annuity > otherAnnuity ? 'A' : 'B'
					},
					{
						id: 'once',
						label: 'Better if done once',
						german: 'Einmalige Durchführung',
						format: choice(['A', 'B']),
						answer: value > second ? 'A' : 'B'
					}
				],
				hint,
				explanation: [
					`A: ${short(value)} / ${show(annuityFactor(rate, years), 4)} = ${euro(annuity)}. B: ${short(second)} / ${show(annuityFactor(rate, other), 4)} = ${euro(otherAnnuity)}.`,
					'If projects are repeated, the annuity goes on forever, so the higher one wins.',
					'If they are only possible once, the net present value decides, as the annuities are paid for a different number of years.'
				]
			};
		},

		target(rng, difficulty) {
			const rate = step(rng, 0.03, 0.09, 0.01);
			const years = int(rng, 4, 9);
			const price = int(rng, 14, 88) * 1100;
			const factor = annuityFactor(rate, years);
			const hint = formula('Income per year = I_{0} / RBF(i, n) + costs per year + surplus');
			if (difficulty === 'easy')
				return {
					question: `A food truck costs ${euro(price)} and is used for ${years} years. How much does it have to earn at the end of each year at least, if the discount rate is ${percent(rate)}?`,
					fields: [
						euroField({
							id: 'income',
							label: 'Earnings per year in €',
							german: 'Mindesteinzahlung',
							value: price / factor,
							mistakes: [{ value: price / years, note: 'You forgot the interest.' }]
						})
					],
					hint,
					explanation: [
						`The net present value is zero if the earnings are worth the price: ${short(price)} / ${show(factor, 4)} = ${euro(price / factor)}.`
					]
				};
			const running = int(rng, 8, 60) * 100;
			const surplus = int(rng, 6, 40) * 50;
			const total = price / factor + running + surplus;
			if (difficulty === 'medium') {
				const customers = int(rng, 11, 48) * 25;
				return {
					question: `An escape room costs ${euro(price)} and ${euro(running)} more at the end of each of its ${years} years. The owner wants a surplus (equivalent annuity) of ${euro(surplus)} per year. The discount rate is ${percent(rate)}, and ${customers} tickets are sold per year. How much has to be earned per year, and per ticket?`,
					fields: [
						euroField({
							id: 'income',
							label: 'Earnings per year in €',
							german: 'Einzahlungen pro Jahr',
							value: total,
							mistakes: [
								{ value: total - surplus, note: 'The surplus is missing.' },
								{ value: price / years + running + surplus, note: 'You forgot the interest.' }
							]
						}),
						euroField({
							id: 'ticket',
							label: 'Price of a ticket in €',
							german: 'Mindestpreis',
							value: total / customers
						})
					],
					hint,
					explanation: [
						`Capital service ${short(price)} / ${show(factor, 4)} = ${euro(price / factor)}, plus ${euro(running)}, plus ${euro(surplus)} = ${euro(total)}.`,
						`Per ticket: ${euro(total / customers)}.`
					]
				};
			}
			const income = Math.round(((price / factor) * int(rng, 72, 94)) / 1000) * 10;
			const gap = price - income * factor;
			return {
				question: `A cooperative wants to build a cable car for ${euro(price)}. It brings ${euro(income)} at the end of each of ${years} years. The discount rate is ${percent(rate)}. A subsidy is paid at t = 1. How high does it have to be at least, and by which share would the price have to fall instead?`,
				fields: [
					euroField({
						id: 'subsidy',
						label: 'Subsidy at t = 1 in €',
						german: 'Mindestförderung',
						value: gap * (1 + rate),
						scale: price,
						mistakes: [
							{ value: gap, note: 'It is only paid after a year, so it has to be higher.' }
						]
					}),
					rateField({
						id: 'share',
						label: 'Lower price in %',
						german: 'Nötige Preissenkung',
						value: gap / price,
						scale: 100,
						mistakes: [{ value: (gap * (1 + rate)) / price, note: 'The price is paid at t = 0.' }]
					})
				],
				hint: formula('C_{0} + subsidy / (1 + i) = 0'),
				explanation: [
					`C_{0} = ${short(income)} · ${show(factor, 4)} − ${short(price)} = ${euro(-gap)}.`,
					`Subsidy: ${show(gap)} · ${short(1 + rate)} = ${euro(gap * (1 + rate))}.`,
					`Lower price: ${show(gap)} / ${short(price)} = ${percent(gap / price, 2)}.`
				]
			};
		},

		payback(rng, difficulty) {
			const rate = step(rng, 0.03, 0.11, 0.01);
			const price = int(rng, 8, 52) * 200;
			const years = difficulty === 'easy' ? 4 : 5;
			let all: number[];
			let discounted: number[];
			let sums: number[];
			do {
				all = [-price, ...randomFlows(rng, price, rate, years, step(rng, 1.12, 1.45, 0.03))];
				discounted = all.map((flow, t) => flow / (1 + rate) ** t);
				sums = cumulate(discounted);
			} while (sums[2] >= 0 || sums[years] < 0);
			const full = sums.findIndex((sum) => sum >= 0);
			const plainSums = cumulate(all);
			const plain = plainSums.findIndex((sum) => sum >= 0);
			const part = (list: number[], year: number, amounts: number[]) =>
				year - 1 + -list[year - 1] / amounts[year];
			const exact = part(sums, full, discounted);
			const hint = formula(
				'Discount the payments, then add them up until the sum isn’t negative any more'
			);
			const explanation = [
				`Discounted payments: ${discounted.map((value) => show(value)).join(', ')}.`,
				`Added up: ${sums.map((value) => show(value)).join(', ')}.`
			];
			const table = flowTable([{ name: 'Cash flow in €', flows: all }]);
			if (difficulty === 'easy') {
				const last = years - 1;
				return {
					question: `The discount rate is ${percent(rate)}. Add up the discounted payments: what is the sum after ${last - 1} years, and in which year is all the money back, with interest?`,
					givenTables: [table],
					fields: [
						euroField({
							id: 'sum',
							label: `Sum after ${last - 1} years in €`,
							german: 'Kumulierter Barwert',
							value: sums[last - 1],
							scale: price,
							mistakes: [{ value: plainSums[last - 1], note: 'Discount the payments first.' }]
						}),
						numberField({
							id: 'year',
							label: 'Paid back in year',
							german: 'Dynamische Amortisationsdauer',
							value: full,
							exact: true,
							mistakes: [{ value: plain, note: 'That is without interest.' }]
						})
					],
					hint,
					explanation
				};
			}
			const fields = [
				numberField({
					id: 'exact',
					label: 'Dynamic payback time in years, two decimals',
					german: 'Dynamische Amortisationsdauer',
					value: exact,
					mistakes: [
						{ value: part(plainSums, plain, all), note: 'That is without interest.' },
						{ value: full, note: 'The money comes in evenly, so use a fraction of the last year.' }
					]
				})
			];
			if (difficulty === 'hard')
				fields.unshift(
					numberField({
						id: 'plain',
						label: 'Static payback time in years, two decimals',
						german: 'Statische Amortisationsdauer',
						value: part(plainSums, plain, all),
						mistakes: [{ value: exact, note: 'The static method doesn’t discount.' }]
					})
				);
			return {
				question: `The discount rate is ${percent(rate)}. After how many years is the money back${difficulty === 'hard' ? ', without and with interest' : ' with interest'}? Within a year, it comes in evenly.`,
				givenTables: [table],
				fields,
				hint,
				explanation: [
					...explanation,
					`${full - 1} + ${show(-sums[full - 1])} / ${show(discounted[full])} = ${show(exact)} years.`,
					'With interest, it always takes at least as long as without.'
				]
			};
		},

		program(rng, difficulty) {
			const count = difficulty === 'easy' ? 3 : 4;
			let projects: Project[];
			let budget: number;
			let best: Project[];
			let isUnique: boolean;
			do {
				projects = Array.from({ length: count }, (_, index) => {
					const price = int(rng, 4, 24) * 50;
					return { name: 'ABCD'[index], price, value: Math.round((price * int(rng, 6, 48)) / 100) };
				});
				const total = projects.reduce((sum, { price }) => sum + price, 0);
				budget = Math.round((total * int(rng, 45, 75)) / 5000) * 50;
				best = bestProgram(projects, budget);
				const rest = bestProgram(
					projects.filter((project) => project !== best[0]),
					budget
				);
				const sum = (list: Project[]) => list.reduce((total, { value }) => total + value, 0);
				const ratios = projects.map(({ price, value }) => value / price);
				isUnique =
					best.length > 0 &&
					sum(best) - sum(rest) > 1 &&
					new Set(ratios.map((ratio) => ratio.toFixed(3))).size === count;
			} while (!isUnique);
			const ratios = projects.map(({ price, value }) => value / price);
			const order = projects.toSorted((a, b) => b.value / b.price - a.value / a.price);
			const table = {
				head: ['Project', ...projects.map(({ name }) => name)],
				rows: [
					['Price in €', ...projects.map(({ price }) => short(price))],
					['Net present value in €', ...projects.map(({ value }) => short(value))]
				]
			};
			const hint = formula('Profitability index: C_{0} / I_{0}');
			const ratioText = `Net present value per euro: ${projects.map(({ name }, index) => `${name} ${show(ratios[index], 3)}`).join(', ')}.`;
			if (difficulty === 'easy')
				return {
					question: `You can invest as often as you like in each project, also in parts of one, but money is limited. Which project comes first, and what is its net present value per euro?`,
					givenTables: [table],
					fields: [
						{
							id: 'first',
							label: 'First choice',
							german: 'Rang 1',
							format: choice(projects.map(({ name }) => name)),
							answer: order[0].name
						},
						numberField({
							id: 'ratio',
							label: 'Net present value per euro, three decimals',
							german: 'Kapitalwertrate',
							value: order[0].value / order[0].price,
							decimals: 3
						})
					],
					hint,
					explanation: [
						ratioText,
						'With limited money, what counts is how much each euro brings, not the size of the net present value.'
					]
				};
			const names = multipleChoice(projects.map(({ name }) => `Project ${name}`));
			const bestValue = best.reduce((sum, { value }) => sum + value, 0);
			const spent = best.reduce((sum, { price }) => sum + price, 0);
			const greedy: Project[] = [];
			let left = budget;
			for (const project of order)
				if (project.price <= left) {
					greedy.push(project);
					left -= project.price;
				}
			const greedyValue = greedy.reduce((sum, { value }) => sum + value, 0);
			const field = {
				id: 'program',
				label: 'Chosen projects',
				german: 'Optimales Investitionsprogramm',
				format: names,
				answer: names.normalize(best.map(({ name }) => `Project ${name}`).join('\n'))!
			};
			return {
				question: `You have ${euro(budget)}. Every project is possible once, completely or not at all. Money that is left over earns the discount rate. Which projects do you choose${difficulty === 'hard' ? ', and what is their net present value in total' : ''}?`,
				givenTables: [table],
				fields: [
					field,
					...(difficulty === 'hard'
						? [
								euroField({
									id: 'value',
									label: 'Net present value in €',
									german: 'Kapitalwert des Programms',
									value: bestValue,
									exact: true,
									mistakes:
										greedyValue === bestValue
											? []
											: [
													{
														value: greedyValue,
														note: 'That follows the ratio only. Check whether another combination uses the money better.'
													}
												]
								})
							]
						: [])
				],
				hint: formula('Compare the combinations that fit into the budget'),
				explanation: [
					`${best.map(({ name }) => name).join(' + ')} cost ${euro(spent)} and have a net present value of ${euro(bestValue)}.`,
					ratioText,
					greedyValue === bestValue
						? 'Here, following this ratio leads to the same choice. That isn’t always so if projects can’t be split.'
						: `Following this ratio would lead to ${greedy.map(({ name }) => name).join(' + ')} with only ${euro(greedyValue)}, as too much money is left over.`
				]
			};
		},

		taxes(rng, difficulty) {
			const tax = pick(rng, [0.2, 0.25, 0.35, 0.4]);
			const gross = pick(rng, [0.05, 0.06, 0.08, 0.12]);
			const rate = gross * (1 - tax);
			const years = difficulty === 'easy' ? 2 : 3;
			const price = int(rng, 7, 38) * 60 * years;
			const flows = randomFlows(rng, price, gross, years, step(rng, 0.95, 1.2, 0.05));
			const hint = formula(
				'i_{s} = i · (1 − s)',
				'Tax: s · (CF_{t} − AfA_{t})',
				'C_{0} = −I_{0} + Σ (CF_{t} − tax_{t}) / (1 + i_{s})^{t}'
			);
			if (difficulty === 'hard') {
				// The first year has a loss, which lowers the taxes later.
				flows[0] = Math.round(((price / years) * int(rng, 35, 75)) / 1000) * 10;
				flows[1] = Math.round(((price / years) * int(rng, 110, 190)) / 1000) * 10;
				flows[2] = Math.round(((price / years) * int(rng, 170, 240)) / 1000) * 10;
			}
			const plan = taxedYears(price, flows, tax, difficulty === 'hard' ? 'carry' : 'refund');
			const refund = taxedYears(price, flows, tax);
			const nets = plan.map(({ net }) => net);
			const value = netPresentValue(rate, [-price, ...nets]);
			const before = netPresentValue(gross, [-price, ...flows]);
			const rule =
				difficulty === 'hard'
					? 'Losses aren’t refunded, but deducted from the profits of the next years (loss carryforward, Verlustvortrag).'
					: 'Losses reduce the taxes of other projects right away.';
			return {
				question: `The tax rate is ${percent(tax)}, also for interest, and the market rate is ${percent(gross)} before taxes. The price is written off evenly over ${years} years. ${rule} What are the payments after taxes, and the net present value?`,
				givenTables: [flowTable([{ name: 'Cash flow in €', flows: [-price, ...flows] }])],
				tables: [
					{
						head: ['Year', 'Tax', 'After tax'],
						rows: plan.map((year, index) => [
							String(index + 1),
							euroField({
								id: `tax-${index}`,
								label: `Tax in year ${index + 1}`,
								value: year.tax,
								scale: price / 5
							}),
							euroField({
								id: `net-${index}`,
								label: `Payment after tax in year ${index + 1}`,
								value: year.net,
								scale: price / 5
							})
						])
					}
				],
				fields: [
					euroField({
						id: 'npv',
						label: 'Net present value after taxes in €',
						german: 'Kapitalwert nach Steuern',
						value,
						scale: price,
						mistakes: [
							{ value: before, note: 'That is before taxes.' },
							{
								value: netPresentValue(gross, [-price, ...nets]),
								note: 'Interest is taxed, too: use the rate after taxes.'
							},
							{
								value: netPresentValue(rate, [-price, ...flows.map((flow) => flow * (1 - tax))]),
								note: 'Depreciation isn’t taxed.'
							},
							...(difficulty === 'hard'
								? [
										{
											value: netPresentValue(rate, [-price, ...refund.map(({ net }) => net)]),
											note: 'Losses aren’t refunded here.'
										}
									]
								: [])
						]
					})
				],
				hint,
				explanation: [
					`Rate after taxes: ${percent(gross)} · (1 − ${short(tax)}) = ${percent(rate)}. Depreciation: ${euro(price / years)} per year.`,
					`Taxable profits: ${plan.map(({ taxable }) => show(taxable)).join(', ')}.`,
					`C_{0} = −${short(price)} + ${plan.map(({ net }, index) => `${show(net)} / ${short(1 + rate)}^{${index + 1}}`).join(' + ')} = ${euro(value)}.`,
					value > before
						? `Before taxes, it was only ${euro(before)}: this is the tax paradox (Steuerparadoxon). The lower rate helps more than the taxes cost.`
						: `Before taxes, it was ${euro(before)}.`
				]
			};
		},

		critical(rng, difficulty) {
			const rate = step(rng, 0.04, 0.1, 0.01);
			const years = int(rng, 3, 8);
			const factor = annuityFactor(rate, years);
			const units = int(rng, 9, 62) * 100;
			const cost = step(rng, 1.5, 8.5, 0.5);
			const margin = step(rng, 2.5, 7.5, 0.5);
			const price = cost + margin;
			const invest = Math.round((units * margin * factor * int(rng, 62, 92)) / 1e5) * 1000;
			const needed = invest / factor;
			const units0 = needed / margin;
			const question = `A machine costs ${euro(invest)} and makes ${short(units)} pieces per year for ${years} years. Each one costs ${euro(cost)} and sells for ${euro(price)}. The discount rate is ${percent(rate)}.`;
			const hint = formula(
				'C_{0} = −I_{0} + x · (p − k) · RBF(i, n) = 0',
				'Solve for the value in question'
			);
			const start = `The payments have to be worth the price of the machine: ${short(invest)} / ${show(factor, 4)} = ${euro(needed)} per year.`;
			const volume = numberField({
				id: 'units',
				label: 'Critical number of pieces per year',
				german: 'Kritische Menge',
				value: units0,
				decimals: 0,
				mistakes: [
					{ value: needed / price, note: 'Each piece also costs something.' },
					{ value: invest / years / margin, note: 'You forgot the interest.' }
				]
			});
			if (difficulty === 'easy')
				return {
					question: `${question} From how many pieces per year on is it worth it?`,
					fields: [volume],
					hint,
					explanation: [start, `x = ${show(needed)} / ${show(margin)} = ${show(units0, 0)} pieces.`]
				};
			const price0 = cost + needed / units;
			const priceField = euroField({
				id: 'price',
				label: 'Critical price per piece in €',
				german: 'Kritischer Absatzpreis',
				value: price0,
				mistakes: [{ value: needed / units, note: 'Add the costs of a piece.' }]
			});
			if (difficulty === 'medium')
				return {
					question: `${question} Which number of pieces and which price may not be undercut, if everything else stays as planned?`,
					fields: [volume, priceField],
					hint,
					explanation: [
						start,
						`x = ${show(needed)} / ${show(margin)} = ${show(units0, 0)} pieces.`,
						`p = ${show(cost)} + ${show(needed)} / ${short(units)} = ${euro(price0)}.`
					]
				};
			const dropPrice = 1 - price0 / price;
			const dropUnits = 1 - units0 / units;
			return {
				question: `${question} By how many percent may the price fall at most, by how many the number of pieces, and which of them is the more critical one?`,
				fields: [
					rateField({
						id: 'price',
						label: 'Price may fall by, in %',
						german: 'Spielraum beim Preis',
						value: dropPrice,
						scale: 100
					}),
					rateField({
						id: 'units',
						label: 'Pieces may fall by, in %',
						german: 'Spielraum bei der Menge',
						value: dropUnits,
						scale: 100
					}),
					{
						id: 'critical',
						label: 'More critical',
						german: 'Kritischer',
						format: choice(['Price', 'Pieces']),
						answer: dropPrice < dropUnits ? 'Price' : 'Pieces'
					}
				],
				hint,
				explanation: [
					start,
					`Critical price: ${euro(price0)}, which is ${percent(dropPrice, 2)} below ${euro(price)}.`,
					`Critical number: ${show(units0, 0)}, which is ${percent(dropUnits, 2)} below ${short(units)}.`,
					'The smaller the leeway, the more exact the forecast has to be. If fewer pieces are sold, their costs disappear as well, so the price is more critical.'
				]
			};
		},

		...quizGenerators<'uncertainty'>({
			uncertainty: {
				easy: [
					...classify('Which method for uncertain investments is it?', uncertaintyMethods, [
						{
							text: 'All planned payments in are reduced by 10% to be safe.',
							answer: 'Corrections',
							why: 'A flat deduction (Korrekturverfahren) is simple, but arbitrary.'
						},
						{
							text: 'The net present value is calculated for a good, a normal and a bad economy.',
							answer: 'Scenario analysis',
							why: 'Each scenario is a consistent set of values (Szenariotechnik).'
						},
						{
							text: 'How far may the price fall until the net present value is zero?',
							answer: 'Sensitivity analysis',
							why: 'It looks for the critical value (Sensitivitätsanalyse).'
						},
						{
							text: 'The result is a probability distribution of the net present value.',
							answer: 'Risk analysis',
							why: 'The Risikoanalyse uses distributions of the uncertain values.'
						}
					]),
					{
						text: 'Which of these methods show what happens if the plan is wrong, instead of one single result?',
						correct: ['Sensitivity analysis', 'Scenario analysis', 'Risk analysis'],
						wrong: ['Corrections'],
						why: 'Corrections still give a single number, only a more pessimistic one.'
					}
				],
				medium: [
					...classify('Which method for uncertain investments is it?', uncertaintyMethods, [
						{
							text: 'A premium of 3 percentage points is added to the discount rate.',
							answer: 'Corrections',
							why: 'A risk premium on the rate is a correction as well. It hits later payments harder.'
						},
						{
							text: 'Only one value changes at a time, all others stay as planned.',
							answer: 'Sensitivity analysis',
							why: 'It shows which value the result depends on the most.'
						},
						{
							text: 'Exchange rate, demand and energy price change together, in a way that fits.',
							answer: 'Scenario analysis',
							why: 'Unlike a sensitivity analysis, it can show dependent values.'
						},
						{
							text: 'Random numbers are drawn thousands of times for all uncertain values.',
							answer: 'Risk analysis',
							why: 'A simulation leads to the distribution of the result.'
						}
					]),
					{
						text: 'What are ways to correct an investment calculation for risk?',
						correct: [
							'A higher discount rate',
							'Lower payments in',
							'Higher payments out',
							'A shorter term'
						],
						wrong: ['A higher residual value'],
						why: 'All of them lower the net present value. A higher residual value would raise it.'
					}
				],
				hard: [
					...classify('Which method for uncertain investments is it?', uncertaintyMethods, [
						{
							text: 'Many small deductions add up, so even good projects look bad.',
							answer: 'Corrections',
							why: 'This is their main weakness: they always work in the same, pessimistic direction.'
						},
						{
							text: 'It names the least favorable values that are still acceptable, but not how likely they are.',
							answer: 'Sensitivity analysis',
							why: 'Critical values have no probabilities.'
						},
						{
							text: 'It answers how likely it is to lose money.',
							answer: 'Risk analysis',
							why: 'Only a distribution of the result contains this probability.'
						},
						{
							text: 'It shows how wide the range between the best and the worst case is, for a few cases.',
							answer: 'Scenario analysis',
							why: 'The number of cases is small, and they are described completely.'
						}
					]),
					{
						text: 'What does a risk analysis need that a sensitivity analysis doesn’t?',
						correct: [
							'Probability distributions of the inputs',
							'How the inputs depend on each other'
						],
						wrong: ['A discount rate', 'A plan of the payments'],
						why: 'Both need the discount rate and the plan. Distributions and dependencies are hard to get, which is the main problem of a risk analysis.'
					}
				]
			}
		}),

		...quizGenerators<'reasons'>({
			reasons: {
				easy: [
					{
						text: 'What does an equivalent annuity of €500 mean?',
						answer: 'The project brings €500 more per year than the capital market',
						wrong: [
							'The project pays out €500 per year',
							'The loan of the project costs €500 per year',
							'The net present value is €500'
						],
						why: 'It spreads the net present value evenly over the years, with interest.'
					},
					{
						text: 'What is true for the dynamic payback time of an investment with positive payments in?',
						correct: [
							'It is at least as long as the static one',
							'It rises with the discount rate'
						],
						wrong: ['It is always a whole number of years', 'It ignores interest'],
						why: 'Discounting makes the payments in smaller, so it takes longer until they add up to the price.'
					},
					{
						text: 'What does the standard tax model do with the discount rate?',
						answer: 'It reduces it by the taxes on interest',
						wrong: [
							'It adds the tax rate to it',
							'It leaves it unchanged',
							'It replaces it with the tax rate'
						],
						why: 'The alternative on the capital market is taxed as well: i_{s} = i · (1 − s).'
					}
				],
				medium: [
					{
						text: 'What does the payback time say nothing about?',
						correct: ['Payments after the money is back', 'How much richer the investor gets'],
						wrong: [
							'How long the money is at risk',
							'Whether the price is earned back during the term'
						],
						why: 'So it should only be used together with another method, such as the net present value.'
					},
					{
						text: 'Why does depreciation change the value of a project, although it isn’t a payment?',
						answer: 'It lowers the taxable profit, and taxes are payments',
						wrong: [
							'It is paid to the seller each year',
							'It raises the residual value',
							'It lowers the discount rate'
						],
						why: 'The earlier it can be deducted, the earlier taxes are saved. So faster depreciation is an advantage.'
					},
					{
						text: 'You can’t borrow more than your budget, and all projects can be split. How do you choose?',
						answer: 'By the net present value per euro of the price',
						wrong: [
							'By the net present value',
							'By the price, the cheapest one first',
							'By the payback time'
						],
						why: 'The money is the bottleneck, so it goes where each euro brings the most. With unlimited money, every project with a positive value is carried out.'
					}
				],
				hard: [
					{
						text: 'The tax rate rises, but the net present value rises, too. How can that be?',
						answer: 'The payments lie far in the future, and the rate after taxes falls',
						wrong: [
							'The project makes losses only',
							'Taxes are paid at t = 0',
							'Depreciation is higher than the price'
						],
						why: 'In the tax paradox (Steuerparadoxon), the alternative on the capital market suffers more from the taxes than the project.'
					},
					{
						text: 'Losses can only be carried forward instead of being refunded. What is true?',
						correct: [
							'The taxes are saved later',
							'The net present value isn’t higher than with a refund'
						],
						wrong: [
							'The tax payments add up to a higher sum in any case',
							'The rate after taxes changes'
						],
						why: 'If later profits are high enough, the sum of taxes is the same. The disadvantage is only the lost interest.'
					},
					{
						text: 'Projects are repeated forever. Which rule leads to the same choice as the net present value of the whole chain?',
						answer: 'The highest equivalent annuity',
						wrong: [
							'The highest net present value of a single project',
							'The shortest term',
							'The highest internal rate of return'
						],
						why: 'The value of the infinite chain is the annuity divided by i, so both have the same order.'
					}
				]
			}
		})
	}
};
