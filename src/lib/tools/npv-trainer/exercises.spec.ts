import { expect, it } from 'vitest';
import { fieldsOf } from '#lib/trainer/exercise.js';
import { samples } from '#lib/trainer/testing.js';
import { npvTrainer } from './exercises';

it('only asks for numbers of internal rates that are among the options', () => {
	for (const difficulty of ['easy', 'medium', 'hard'] as const)
		for (const exercise of samples(npvTrainer, 'irr-count', difficulty)) {
			const possible = fieldsOf(exercise).find(({ id }) => id === 'possible')!;
			expect(possible.format.options).toContain(possible.answer);
		}
});

it('draws curves that cross at the answer', () => {
	for (const { figure, fields } of samples(npvTrainer, 'chart', 'hard')) {
		if (figure?.type !== 'chart') throw new Error('No chart');
		const [a, b] = figure.series.map(({ points }) => points);
		const crossing = Number(fields![0].answer);
		expect(a[crossing][1]).toBeCloseTo(b[crossing][1]);
		expect(b[crossing][1]).toBeGreaterThan(0);
		expect(a[crossing - 1][1]).toBeGreaterThan(b[crossing - 1][1]);
		expect(a[crossing + 1][1]).toBeLessThan(b[crossing + 1][1]);
	}
});
