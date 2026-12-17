import { int, pick, type AnswerFormat, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { bits } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { addShift, partialProducts, toBits } from './multiply';

type Kind = 'parallel' | 'add-shift' | 'designs';

const word = (width: number): AnswerFormat => ({ ...bits, width });

const designs = ['Parallel multiplier', 'Add-shift multiplier'] as const;

export const multipliersTrainer: TrainerDefinition<Kind, never> = {
	slug: 'multipliers',
	kinds: {
		parallel: 'Partial products',
		'add-shift': 'Add and shift',
		designs: 'Compare multipliers'
	},
	difficulties: {
		easy: 'Three bits, basic ideas',
		medium: 'Factors of different lengths',
		hard: 'Five bits, all registers, optimization'
	},
	targetSeconds: { parallel: 50, 'add-shift': 60, designs: 25 },
	generators: {
		// Two factors with four bits are left out, as they are the usual example.
		parallel(rng, difficulty) {
			const [m, n] = { easy: [3, 3], medium: [5, 3], hard: [5, 4] }[difficulty];
			const x = int(rng, 2 ** (m - 1) + 1, 2 ** m - 1);
			const y = int(rng, 2 ** (n - 1) + 1, 2 ** n - 1);
			const width = m + n;
			const parts = partialProducts(x, y, n);
			return {
				question: `Multiply these binary numbers like a parallel multiplier does. Write each partial product (Teilprodukt) with ${width} bits, already shifted to its position.`,
				given: [`${toBits(x, m)} · ${toBits(y, n)}`],
				tables: [
					{
						head: ['Row', 'Bit', `Value (${width} bits)`],
						rows: [
							...parts.map((part, index) => [
								`Partial product ${index}`,
								toBits(y, n)[n - 1 - index],
								{
									id: `part-${index}`,
									label: `Partial product ${index}`,
									format: word(width),
									answer: toBits(part, width),
									diagnose: (wrong: string) =>
										part && index && wrong === toBits(x, width)
											? `It has to be shifted to the left by ${index}.`
											: undefined
								}
							]),
							[
								'Product',
								'',
								{
									id: 'product',
									label: 'Product',
									format: word(width),
									answer: toBits(x * y, width)
								}
							]
						]
					}
				],
				explanation: [
					`Each bit of the second factor, starting on the right, is combined with all bits of ${toBits(x, m)} by AND gates. So a partial product is either 0 or the shifted first factor.`,
					'Adders in the rows below add up the partial products.',
					`Check: ${x} · ${y} = ${parts.join(' + ')} = ${x * y}.`
				]
			};
		},

		'add-shift'(rng, difficulty) {
			const size = difficulty === 'easy' ? 3 : 5;
			const x = int(rng, 2 ** (size - 1) + 1, 2 ** size - 1);
			const y = int(rng, 2 ** (size - 1) + 1, 2 ** size - 1);
			const steps = addShift(x, y, size);
			const hard = difficulty === 'hard';
			const width = 2 * size;
			return {
				question: `An add-shift multiplier calculates ${toBits(x, size)} · ${toBits(y, size)}. The multiplicand (Multiplikand) is ${toBits(x, size)}, the multiplier (Multiplikator) ${toBits(y, size)}, and the product starts at 0. ${hard ? `The multiplicand and the product have ${width} bits` : `The product has ${width} bits`}. What do the registers contain after each step, that is, after adding and shifting?`,
				tables: [
					{
						head: ['Step', 'Multiplier', ...(hard ? ['Multiplicand'] : []), 'Product'],
						rows: steps.map(({ product, multiplicand, multiplier }, index) => [
							String(index + 1),
							{
								id: `multiplier-${index}`,
								label: `Multiplier after step ${index + 1}`,
								format: word(size),
								answer: toBits(multiplier, size)
							},
							...(hard
								? [
										{
											id: `multiplicand-${index}`,
											label: `Multiplicand after step ${index + 1}`,
											format: word(width),
											// The highest bit leaves the register in the last step.
											answer: toBits(multiplicand % 2 ** width, width)
										}
									]
								: []),
							{
								id: `product-${index}`,
								label: `Product after step ${index + 1}`,
								format: word(width),
								answer: toBits(product, width)
							}
						])
					}
				],
				explanation: [
					'In each step, the lowest bit of the multiplier decides: with 1, the multiplicand is added to the product, with 0, the product stays as it is. Then the multiplicand shifts to the left, and the multiplier to the right.',
					...steps.map(({ lowest, product }, index) =>
						lowest
							? `Step ${index + 1}: the lowest bit is 1, so add ${x * 2 ** index}. The product is ${product}.`
							: `Step ${index + 1}: the lowest bit is 0, so the product is still ${product}.`
					),
					`The result is ${x} · ${y} = ${x * y} = ${toBits(x * y, width)}.`
				]
			};
		},

		...quizGenerators<'designs'>({
			designs: {
				easy: [
					...classify('Which multiplier (Multiplizierwerk) does it describe?', designs, [
						{
							text: 'It needs a clock and several steps.',
							answer: 'Add-shift multiplier',
							why: 'It uses a single adder again and again, once per bit of the multiplier.'
						},
						{
							text: 'It only consists of AND gates and adders.',
							answer: 'Parallel multiplier',
							why: 'It is a combinational circuit (Schaltnetz), so it needs no registers.'
						}
					]),
					{
						text: 'What is true for the product of two binary numbers with n bits each?',
						correct: ['It has at most 2n bits', 'It is a sum of shifted copies of one factor'],
						wrong: ['It has at most n + 1 bits', 'It is always an even number'],
						why: 'Multiplying by a single bit gives 0 or the number itself. Only the shifts and the sum take work.'
					}
				],
				medium: [
					{
						text: 'Which parts does an add-shift multiplier contain?',
						correct: ['Shift registers', 'A state machine for the control', 'An adder'],
						wrong: ['One adder per bit of the multiplier', 'A table with all products'],
						why: 'The state machine (Steuerwerk) decides when to add and to shift, and counts the steps.'
					},
					{
						text: 'What does one cell of a parallel multiplier do, apart from the first row?',
						answer: 'It adds x ∧ y to the sum from above and a carry',
						wrong: [
							'It stores x ∧ y until the next clock edge',
							'It shifts the sum from above by one position',
							'It compares x with y and passes on the larger one'
						],
						why: 'It is an AND gate with a full adder. The first row only needs the AND gates, as there is nothing to add yet.'
					},
					{
						text: 'What is the main advantage of a parallel multiplier?',
						answer: 'It is fast, as it doesn’t need several cycles',
						wrong: [
							'It is small, as it only needs a single adder',
							'It works with factors of any length',
							'It uses less energy for every product'
						],
						why: 'In return, its area grows with the square of the number of bits.'
					},
					{
						text: 'Why do some cells of a parallel multiplier only need a half adder?',
						answer: 'Only two bits arrive there, as no carry comes from the right',
						wrong: [
							'Their partial product is always 0 there',
							'Their results are only needed for the carry',
							'The highest bit of a product is never needed'
						],
						why: 'At the right end of each row of adders, there is no neighbor that could pass on a carry. A full adder with a constant 0 would work as well, but needs more gates.'
					}
				],
				hard: [
					(rng) => {
						const n = pick(rng, [6, 8, 12, 16, 24]);
						return {
							text: `How many AND gates does a parallel multiplier for two factors with ${n} bits each need for its partial products?`,
							answer: String(n * n),
							wrong: [String(2 * n), String(n), String(n * (n - 1))],
							why: `Every bit of one factor is combined with every bit of the other one: ${n} · ${n} = ${n * n}.`
						};
					},
					{
						text: 'How can an add-shift multiplier become faster?',
						correct: [
							'Stop as soon as the multiplier is 0',
							'Add and shift in the same cycle',
							'Use an adder with faster carries'
						],
						wrong: ['Use longer registers for the product'],
						why: 'Others look at two bits of the multiplier per step, which halves the number of steps.'
					},
					{
						text: 'How can an add-shift multiplier save a register?',
						answer: 'The multiplier shares the lower half of the product register',
						wrong: [
							'The multiplicand is calculated again from the product',
							'The product is only stored after the very last step',
							'The multiplicand and the multiplier take turns'
						],
						why: 'When the product shifts to the right, each step frees one bit of the multiplier and needs one more for the product. Then the multiplicand doesn’t have to shift, and an adder with half the width is enough.'
					},
					{
						text: 'The control of an add-shift multiplier has finished one shift. What does it have to check next?',
						answer: 'Whether all bits of the multiplier were processed',
						wrong: [
							'Whether the product is larger than the multiplicand',
							'Whether the last addition had a carry',
							'Whether the multiplicand is an odd number'
						],
						why: 'If not, it continues with the new lowest bit. A counter or the empty multiplier shows the end.'
					}
				]
			}
		})
	}
};
