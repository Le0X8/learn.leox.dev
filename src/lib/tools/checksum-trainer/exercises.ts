import {
	int,
	pick,
	type ExerciseTable,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { bits, yesNo } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { coverage } from './coverage';

/** Adds words of `width` bits; whatever is carried out on the left is added again on the right. */
export function onesComplementSum(words: readonly number[], width: number): number {
	const size = 2 ** width;
	return words.reduce((sum, word) => {
		const next = sum + word;
		return next >= size ? next - size + 1 : next;
	}, 0);
}

export function checksum(words: readonly number[], width: number): number {
	return 2 ** width - 1 - onesComplementSum(words, width);
}

const toBits = (value: number, width: number) => value.toString(2).padStart(width, '0');
const grouped = (value: number, width: number) =>
	toBits(value, width).replace(/(?=(?:.{4})+$)(?!^)/g, ' ');

const sizes = {
	easy: { count: 2, width: 8 },
	medium: { count: 4, width: 8 },
	hard: { count: 3, width: 16 }
} as const;

const wordTable = (words: readonly number[], width: number): ExerciseTable => ({
	head: ['', 'Bits'],
	rows: words.map((word, index) => [`Word ${index + 1}`, grouped(word, width)])
});

/** Every intermediate sum. */
function additionSteps(words: readonly number[], width: number): ExerciseTable {
	const rows = [['Word 1', grouped(words[0], width)]];
	let sum = words[0];
	for (const [index, word] of words.slice(1).entries()) {
		const carry = sum + word >= 2 ** width;
		sum = onesComplementSum([sum, word], width);
		rows.push(
			[`+ word ${index + 2}`, grouped(word, width)],
			[carry ? '= sum, with the carry added' : '= sum', grouped(sum, width)]
		);
	}
	return { caption: 'Step by step', head: ['', 'Bits'], rows };
}

const randomWords = (rng: Rng, count: number, width: number) =>
	Array.from({ length: count }, () => int(rng, 2 ** (width - 3), 2 ** width - 2));

/** Flips one bit, or the same column in two words so that the sum stays the same. */
function damage(rng: Rng, words: readonly number[], width: number, flips: 1 | 2): number[] {
	const damaged = [...words];
	if (flips === 1) {
		damaged[int(rng, 0, words.length - 1)] ^= 2 ** int(rng, 0, width - 1);
		return damaged;
	}
	const candidates = Array.from({ length: width }, (_, column) => 2 ** column).filter(
		(mask) => new Set(words.map((word) => word & mask)).size === 2
	);
	if (!candidates.length) return damage(rng, words, width, 1);
	const mask = pick(rng, candidates);
	damaged[words.findIndex((word) => word & mask)] ^= mask;
	damaged[words.findIndex((word) => !(word & mask))] ^= mask;
	return damaged;
}

type Kind = 'compute' | 'verify' | 'limits' | 'coverage';

export const checksumTrainer: TrainerDefinition<Kind, ExerciseTable> = {
	slug: 'checksum-trainer',
	kinds: {
		compute: 'Compute the checksum',
		verify: 'Check received words',
		limits: 'What it can detect',
		coverage: 'What it covers'
	},
	difficulties: {
		easy: 'Two 8-bit words',
		medium: 'Four 8-bit words',
		hard: 'Three 16-bit words, as in UDP and TCP'
	},
	targetSeconds: { compute: 60, verify: 60, limits: 25, coverage: 20 },
	generators: {
		compute(rng, difficulty) {
			const { count, width } = sizes[difficulty];
			const words = randomWords(rng, count, width);
			const sum = onesComplementSum(words, width);
			return {
				question:
					'Protect these words with an Internet checksum (Internet-Prüfsumme): add them in ones’ complement, then invert the sum.',
				givenTables: [wordTable(words, width)],
				fields: [
					{
						id: 'sum',
						label: 'Sum, with all carries added',
						german: 'Summe mit Überträgen',
						format: bits,
						answer: toBits(sum, width),
						diagnose: (wrong) =>
							wrong.length > width
								? `The sum has ${width} bits. Add the carry on the right instead of keeping it.`
								: wrong.length === width &&
									  parseInt(wrong, 2) === words.reduce((a, b) => a + b, 0) % 2 ** width
									? 'A carry out of the left end has to be added on the right.'
									: undefined
					},
					{
						id: 'checksum',
						label: 'Checksum',
						german: 'Prüfsumme (Einerkomplement)',
						format: bits,
						answer: toBits(checksum(words, width), width),
						diagnose: (wrong) =>
							wrong === toBits(sum, width) ? 'Invert every bit of the sum.' : undefined
					}
				],
				solution: additionSteps(words, width),
				explanation: [
					'Add column by column from the right. If a 1 is carried out of the left end, add it on the right (Übertrag).',
					`Inverting every bit of ${grouped(sum, width)} gives the checksum ${grouped(checksum(words, width), width)}.`
				]
			};
		},

		verify(rng, difficulty) {
			const { count, width } = sizes[difficulty];
			const sent = randomWords(rng, count, width);
			const all = [...sent, checksum(sent, width)];
			const flips = pick(rng, [0, 1, 1, 2] as const);
			const received = flips ? damage(rng, all, width, flips) : all;
			const sum = onesComplementSum(received, width);
			const detected = sum !== 2 ** width - 1;
			const changed = received.some((word, index) => word !== all[index]);
			return {
				question:
					'A receiver adds all words and the checksum in ones’ complement. What does it get, and does it notice an error?',
				givenTables: [
					{
						head: ['', 'Bits'],
						rows: received.map((word, index) => [
							index < count ? `Word ${index + 1}` : 'Checksum',
							grouped(word, width)
						])
					}
				],
				fields: [
					{
						id: 'sum',
						label: 'Sum, with all carries added',
						german: 'Summe mit Überträgen',
						format: bits,
						answer: toBits(sum, width)
					},
					{
						id: 'detected',
						label: 'Does the receiver notice an error?',
						german: 'Wird ein Fehler erkannt?',
						format: yesNo,
						answer: detected ? 'yes' : 'no'
					}
				],
				solution: additionSteps(received, width),
				explanation: [
					'Words and checksum always add up to ones only if nothing was changed.',
					detected
						? `The sum ${grouped(sum, width)} contains a 0, so the segment is discarded.`
						: 'The sum consists of ones only, so the receiver accepts the segment.',
					...(changed && !detected
						? [
								'It is damaged nevertheless: in two words, the same column was flipped in opposite directions, which cancels out.'
							]
						: [])
				]
			};
		},

		...quizGenerators<'limits' | 'coverage'>({
			coverage,
			limits: {
				easy: [
					{
						text: 'What does a receiver expect when it adds all words and the checksum?',
						answer: 'A result of ones only',
						wrong: ['A result of zeros only', 'The checksum itself', 'An even number'],
						why: 'The checksum is the inverted sum of the words. A number plus its inverse has a 1 in every column.'
					},
					{
						text: 'What happens to a carry out of the leftmost column?',
						answer: 'It is added on the right',
						wrong: ['It is dropped', 'It makes the word longer', 'It counts as an error'],
						why: 'This is how addition in ones’ complement (Einerkomplement) works. No information about the carry gets lost.'
					},
					{
						text: 'What does a sender do to calculate the Internet checksum?',
						correct: [
							'It adds all 16-bit words',
							'It adds a carry on the right again',
							'It inverts all bits of the sum'
						],
						wrong: ['It multiplies neighboring words', 'It sorts the words by size'],
						why: 'Because of the inversion, the receiver gets ones only when it adds all words and the checksum. If not, a UDP receiver discards the segment.'
					}
				],
				medium: [
					{
						text: 'Exactly one bit flips on the way. Can that stay unnoticed?',
						answer: 'No, the sum always changes',
						wrong: [
							'Yes, if the bit is in the last word',
							'Yes, if a carry occurs in this column',
							'Yes, if the bit is in the checksum itself'
						],
						why: 'A single flipped bit changes the sum by a power of two, and nothing else can balance that.'
					},
					{
						text: 'In column 3, one word changes from 0 to 1 and another one from 1 to 0. What does the receiver notice?',
						answer: 'Nothing, because the sum stays the same',
						wrong: [
							'An error, because two bits are wrong',
							'An error, but only with 16-bit words',
							'An error in both of the words'
						],
						why: 'The two changes cancel each other out. The checksum cannot detect all errors with two bits.'
					},
					{
						text: 'Which of these errors does the Internet checksum always detect?',
						correct: ['A single flipped bit in a word', 'A single flipped bit in the checksum'],
						wrong: ['Two swapped words', 'Two flipped bits in different words'],
						why: 'The order doesn’t affect a sum, and two flipped bits in the same column can cancel out. A single one always changes the result.'
					}
				],
				hard: [
					{
						text: 'Why do UDP and TCP have a checksum although Ethernet already checks every frame?',
						answer: 'Errors can also occur inside routers and on other links',
						wrong: [
							'Ethernet only checks the addresses of the frame',
							'The Ethernet check is removed by the sender',
							'Only two checks together can correct an error'
						],
						why: 'Ethernet only protects one hop. The check between the end systems covers the whole way, including the memory of the routers.'
					},
					{
						text: 'Both bits in column 5 of two words change from 0 to 1. What does the receiver notice?',
						answer: 'An error, because the sum changes',
						wrong: [
							'Nothing, because two errors cancel out',
							'Nothing, because the carry is added again',
							'An error, and it can correct both bits'
						],
						why: 'Two errors only cancel out if they go in opposite directions. Here, the sum grows by twice the value of the column.'
					},
					{
						text: 'Which statements about the Internet checksum are true?',
						correct: [
							'It may miss some errors',
							'An attacker can calculate a matching one',
							'The receiver needs no secret to check it'
						],
						wrong: ['It shows which bit is wrong', 'It proves who sent the segment'],
						why: 'It only detects random errors (Fehlererkennung). Protection against tampering needs a signature or a keyed hash.'
					}
				]
			}
		})
	}
};
