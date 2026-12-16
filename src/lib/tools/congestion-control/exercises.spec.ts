import { expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { congestionTrainer } from './exercises';
import { lose, simulate } from './window';

const windows = (rounds: { window: number }[]) => rounds.map(({ window }) => window);

it('starts over after a timeout', () => {
	const rounds = simulate(6, [{ at: 8, loss: 'timeout', duplicates: 1 }], 4);
	expect(windows(rounds)).toEqual([1, 2, 4, 6, 7, 8, 1, 2, 4, 5, 6]);
});

it('recovers fast after three duplicate ACKs', () => {
	const rounds = simulate(6, [{ at: 8, loss: 'three duplicate ACKs', duplicates: 2 }], 2);
	expect(windows(rounds)).toEqual([1, 2, 4, 6, 7, 8, 7, 8, 9, 4, 5, 6]);
});

it('treats every loss the same in Tahoe', () => {
	const state = { window: 18, threshold: 12, phase: 'congestion avoidance' } as const;
	for (const loss of ['timeout', 'three duplicate ACKs'] as const)
		expect(lose(state, loss, 'Tahoe')).toEqual({ window: 1, threshold: 9, phase: 'slow start' });
});

it.each(levels)('%s: the cause can be read from the graph', (level) => {
	for (const exercise of samples(congestionTrainer, 'graph', level)) {
		const { rounds } = exercise.figure!;
		expect(rounds.length).toBeLessThan(45);
		const { round, cause } = answersOf(exercise);
		expect(rounds[Number(round)].window === 1).toBe(cause === 'timeout');
		// Otherwise, the drop would not be visible.
		expect(rounds[Number(round)].window).toBeLessThan(rounds[Number(round) - 1].window);
	}
});
