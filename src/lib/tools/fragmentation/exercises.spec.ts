import { expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { fragment, fragmentationTrainer } from './exercises';

it('gives every fragment a header and counts offsets in blocks of 8 bytes', () => {
	expect(fragment(1820, 820)).toEqual([
		{ length: 820, more: 1, offset: 0 },
		{ length: 820, more: 1, offset: 100 },
		{ length: 220, more: 0, offset: 200 }
	]);
	expect(fragment(500, 820)).toEqual([{ length: 500, more: 0, offset: 0 }]);
});

it('only uses multiples of 8', () => {
	// 110 − 20 = 90 bytes are free, 88 can be used.
	expect(fragment(220, 110)).toEqual([
		{ length: 108, more: 1, offset: 0 },
		{ length: 108, more: 1, offset: 11 },
		{ length: 44, more: 0, offset: 22 }
	]);
});

it.each(levels)('%s: fragments contain all data and fit the MTU', (level) => {
	for (const exercise of samples(fragmentationTrainer, 'split', level)) {
		const answers = answersOf(exercise);
		const [, total, mtu] = /is (\d+) bytes long.* MTU of (\d+)/
			.exec(exercise.question)!
			.map(Number);
		const rows = exercise.tables![0].rows.length;
		let data = 0;
		for (let index = 0; index < rows; index++) {
			expect(Number(answers[`offset-${index}`]) * 8).toBe(data);
			expect(Number(answers[`length-${index}`])).toBeLessThanOrEqual(mtu);
			expect(answers[`more-${index}`]).toBe(index < rows - 1 ? '1' : '0');
			data += Number(answers[`length-${index}`]) - 20;
		}
		expect(data + 20).toBe(total);
	}
});
