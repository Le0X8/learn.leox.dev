import { int, pick, type Field, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { bit } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

type Kind = 'ripple' | 'lookahead' | 'designs';

const bitOf = (value: number, index: number) => (value >> index) & 1;

/** Generate, propagate, carry and sum of every position, the lowest one first. */
export function add(a: number, b: number, width: number, carryIn = 0) {
	const positions: { g: number; p: number; carry: number; sum: number }[] = [];
	let carry = carryIn;
	for (let index = 0; index < width; index++) {
		const [x, y] = [bitOf(a, index), bitOf(b, index)];
		const sum = x ^ y ^ carry;
		const [g, p] = [x & y, x | y];
		carry = g | (p & carry);
		positions.push({ g, p, carry, sum });
	}
	return positions;
}

/** Tries until one position generates a carry and another one passes it on. */
function interesting<Sum extends { result: ReturnType<typeof add> }>(create: () => Sum): Sum {
	for (;;) {
		const sum = create();
		const { result } = sum;
		if (result.some(({ g }) => g) && result.some(({ g, carry }) => carry && !g)) return sum;
	}
}

/** Columns from the highest position to the lowest one, as numbers are written. */
const columns = (width: number) => Array.from({ length: width }, (_, index) => width - 1 - index);

export const addersTrainer: TrainerDefinition<Kind, never> = {
	slug: 'adders',
	kinds: {
		ripple: 'Ripple-carry adder',
		lookahead: 'Carry-lookahead adder',
		designs: 'Compare adders'
	},
	difficulties: {
		easy: 'Small numbers, basic ideas',
		medium: 'More positions, a carry at the input',
		hard: 'Long numbers, delays and costs'
	},
	targetSeconds: { ripple: 40, lookahead: 60, designs: 25 },
	generators: {
		ripple(rng, difficulty) {
			const width = { easy: 3, medium: 5, hard: 6 }[difficulty];
			const max = 2 ** width - 1;
			const carryIn = difficulty === 'easy' ? 0 : int(rng, 0, 1);
			const { a, b, result } = interesting(() => {
				const [a, b] = [int(rng, 1, max), int(rng, 1, max)];
				return { a, b, result: add(a, b, width, carryIn) };
			});
			const field = (name: 'carry' | 'sum', index: number): Field => ({
				id: `${name}-${index}`,
				label: `${name === 'carry' ? 'C' : 'S'}${index}`,
				format: bit,
				answer: String(result[index][name])
			});
			return {
				question: `An adder made of ${width} full adders (Volladdierer) adds A and B. The carry into position 0 is ${carryIn}. Which carries (Überträge) C and sums S do the full adders calculate?`,
				tables: [
					{
						head: ['Bit', ...columns(width).map(String)],
						rows: [
							['A', ...columns(width).map((index) => String(bitOf(a, index)))],
							['B', ...columns(width).map((index) => String(bitOf(b, index)))],
							['C', ...columns(width).map((index) => field('carry', index))],
							['S', ...columns(width).map((index) => field('sum', index))]
						]
					}
				],
				explanation: [
					'Start on the right. S is 1 if an odd number of A, B and the carry from the right is 1. The carry C of a position is 1 if at least two of them are 1.',
					`C from right to left: ${result.map(({ carry }) => carry).join(', ')}. Each one is an input of the next position on the left.`,
					`Check: ${a} + ${b}${carryIn ? ' + 1' : ''} = ${a + b + carryIn}${
						result[width - 1].carry
							? `, which is ${2 ** width} (the last carry) + ${(a + b + carryIn) % 2 ** width}`
							: ''
					}.`
				]
			};
		},

		lookahead(rng, difficulty) {
			// The usual four positions are left out.
			const width = { easy: 3, medium: 5, hard: 6 }[difficulty];
			const max = 2 ** width - 1;
			const carryIn = difficulty === 'easy' ? 0 : int(rng, 0, 1);
			const { a, b, result } = interesting(() => {
				const [a, b] = [int(rng, 1, max), int(rng, 1, max)];
				return { a, b, result: add(a, b, width, carryIn) };
			});
			const field = (name: 'g' | 'p' | 'carry' | 'sum', index: number): Field => ({
				id: `${name}-${index}`,
				label: `${{ g: 'g', p: 'p', carry: 'C', sum: 'S' }[name]}${index}`,
				format: bit,
				answer: String(result[index][name])
			});
			const row = (title: string, name: 'g' | 'p' | 'carry' | 'sum') => [
				title,
				...columns(width).map((index) => field(name, index))
			];
			const reasons = result.map(({ g, carry }, index) => {
				if (g) return `C${index} = 1, generated at position ${index}`;
				if (!carry) return `C${index} = 0`;
				let source = index;
				while (source >= 0 && !result[source].g) source--;
				return `C${index} = 1, ${source < 0 ? 'the carry at the input is' : `generated at position ${source} and`} passed on`;
			});
			return {
				question: `A carry-lookahead adder adds A and B. The carry into position 0 is ${carryIn}. Calculate generate g = A ∧ B and propagate p = A ∨ B first, then the carries C and the sums S.`,
				tables: [
					{
						head: ['Bit', ...columns(width).map(String)],
						rows: [
							['A', ...columns(width).map((index) => String(bitOf(a, index)))],
							['B', ...columns(width).map((index) => String(bitOf(b, index)))],
							row('g', 'g'),
							row('p', 'p'),
							row('C', 'carry'),
							row('S', 'sum')
						]
					}
				],
				explanation: [
					'A position generates a carry if A and B are 1. It passes on the one from the right if at least one of them is 1.',
					`${reasons.join('; ')}.`,
					'In the circuit, every carry is calculated directly from all g and p and the carry at the input, not from the carry before it.',
					'Many circuits use p = A ⊕ B instead, as the sum needs this XOR anyway. The carries stay the same: where A ⊕ B and A ∨ B differ, both are 1, so g already makes the carry.',
					`S = A ⊕ B ⊕ the carry from the right: ${a} + ${b}${carryIn ? ' + 1' : ''} = ${a + b + carryIn}.`
				]
			};
		},

		...quizGenerators<'designs'>({
			designs: {
				easy: [
					{
						text: 'What does a full adder have that a half adder (Halbaddierer) doesn’t?',
						answer: 'An input for a carry',
						wrong: ['An output for a carry', 'A memory for the sum', 'An input for the clock'],
						why: 'Both have a sum and a carry as outputs. A half adder only adds two bits, so it is only enough for the lowest position.'
					},
					{
						text: 'Which gates form a half adder?',
						answer: 'XOR for the sum, AND for the carry',
						wrong: [
							'OR for the sum, AND for the carry',
							'XOR for the sum, OR for the carry',
							'AND for the sum, XOR for the carry'
						],
						why: 'The sum is 1 if exactly one input is 1, and there is only a carry if both are.'
					},
					{
						text: 'What is needed for a full adder made of smaller parts?',
						correct: ['Two half adders', 'An OR gate'],
						wrong: ['A flip-flop', 'A multiplexer'],
						why: 'The second half adder adds the carry from the right to the sum of the first one. The OR gate combines both carries, as at most one of them is 1.'
					}
				],
				medium: [
					{
						text: 'Why does a ripple-carry adder have this name?',
						answer: 'The carry moves from position to position',
						wrong: [
							'The inputs arrive one after the other',
							'The sum is calculated several times',
							'Each position has a clock of its own'
						],
						why: 'All full adders work at the same time, but a result is only valid once the carry from the right has arrived.'
					},
					{
						text: 'Positions 0 to 2 have p = 1 and g = 0. What does this mean for the carry out of position 2?',
						answer: 'It equals the carry at the input of the adder',
						wrong: [
							'It is always 1, as all three propagate',
							'It is always 0, as none of them generates',
							'It only depends on the bits of position 2'
						],
						why: 'Nobody generates a carry, but all pass one on.'
					},
					{
						text: 'What are advantages of a carry-lookahead adder?',
						correct: [
							'All carries are ready after about the same time',
							'Long numbers hardly slow it down'
						],
						wrong: ['It needs fewer gates', 'Its gates have fewer inputs'],
						why: 'In return, the circuit for the carries (Übertragsgenerator) grows quickly, and its gates need many inputs.'
					},
					{
						text: 'Some adders calculate propagate as p = A ⊕ B instead of A ∨ B. Which statements are true?',
						correct: [
							'The carries are the same with both',
							'The XOR can be used for the sum as well'
						],
						wrong: [
							'Only A ∨ B is correct if both bits are 1',
							'With A ⊕ B, a carry at the input is never passed on'
						],
						why: 'Both only differ if A and B are 1. Then g is 1 and makes the carry anyway. With XOR, S = p ⊕ C, which saves a gate.'
					}
				],
				hard: [
					(rng) => {
						const width = pick(rng, [12, 16, 24, 32, 48]);
						const gate = pick(rng, [2, 3, 5]);
						const time = width * 2 * gate;
						return {
							text: `In a ripple-carry adder for ${width} bits, the carry passes two gates per full adder, with a delay of ${gate} ns each. After how long is the last carry certainly valid?`,
							answer: `${time} ns`,
							wrong: [`${time / 2} ns`, `${2 * gate} ns`, `${time * 2} ns`],
							why: `In the worst case, it passes all positions: ${width} · 2 · ${gate} ns = ${time} ns. The delay grows linearly (linear) with the number of bits.`
						};
					},
					{
						text: 'What is C1 if the formula for C0 is inserted? (∧ binds stronger than ∨, and c is the carry at the input.)',
						answer: 'g1 ∨ p1 ∧ g0 ∨ p1 ∧ p0 ∧ c',
						wrong: ['g1 ∨ p1 ∧ g0 ∨ p0 ∧ c', 'g1 ∧ g0 ∨ p1 ∧ p0 ∧ c', 'g1 ∨ p1 ∨ g0 ∨ p0 ∧ c'],
						why: 'Position 1 generates a carry, or passes on the one of position 0, or both pass on the one at the input.'
					},
					{
						text: 'Why aren’t 64 positions usually connected to a single lookahead circuit?',
						answer: 'Its gates would need far too many inputs',
						wrong: [
							'The carries would be ready at different times',
							'The sums would no longer be correct',
							'A carry can only pass on four positions'
						],
						why: 'Blocks with few positions are combined in a second level instead, with a G and a P for each block.'
					},
					{
						text: 'Which statements about the G and P of a whole block are true?',
						correct: [
							'P is 1 if every position of the block propagates',
							'G doesn’t depend on the carry at the input of the block'
						],
						wrong: [
							'G is 1 only if every position generates',
							'P is 1 as soon as one position propagates'
						],
						why: 'G says that the block creates a carry on its own, which is passed on to its end. With them, blocks can be treated like single positions.'
					}
				]
			}
		})
	}
};
