import { expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { latencyTrainer, transfer } from './exercises';

it('adds a header to every segment', () => {
	// 3 segments: 2500 + 3 · 100 = 2800 bytes = 22400 bits
	expect(transfer(2500, 1000, 100, 1)).toEqual({ segments: 3, total: 2800, ms: 22 });
});

it.each(levels)('%s: the claimed distance is clearly possible or impossible', (level) => {
	const seen = new Set<string>();
	for (const exercise of samples(latencyTrainer, 'max-distance', level)) {
		const { distance, possible } = answersOf(exercise);
		const claimed = Number(/city (\d+) km/.exec(exercise.question)![1]);
		expect(claimed <= Number(distance)).toBe(possible === 'yes');
		expect(Math.abs(claimed / Number(distance) - 1)).toBeGreaterThan(0.2);
		seen.add(possible);
	}
	expect(seen.size).toBe(2);
});

it.each(levels)('%s: all times after the ocean are higher', (level) => {
	for (const exercise of samples(latencyTrainer, 'traceroute', level)) {
		const hop = Number(answersOf(exercise).hop);
		const fastest = exercise.givenTables![0].rows.map((row) =>
			Math.min(...row.slice(2).map((cell) => parseInt(cell as string)))
		);
		// Outliers are above 280 ms more than their neighbors; ignore them before the jump.
		const before = fastest.slice(0, hop - 1).filter((time) => time < 100);
		expect(Math.min(...fastest.slice(hop - 1)) - Math.max(...before)).toBeGreaterThan(60);
	}
});
