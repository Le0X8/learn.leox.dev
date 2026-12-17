import { expect, it } from 'vitest';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { pathDelay } from './delays';
import { latencyTrainer } from './exercises';

it('adds transmission and propagation of every link', () => {
	const links = [
		{ km: 100, mbitPerSecond: 10 },
		{ km: 40, mbitPerSecond: 50 }
	];
	expect(pathDelay(1250, links)).toMatchObject({ transmission: 1200, propagation: 700 });
});

it('only asks for whole numbers', () => {
	for (const kind of ['end-to-end', 'throughput'] as const)
		for (const difficulty of ['easy', 'medium', 'hard'] as const)
			for (const exercise of samples(latencyTrainer, kind, difficulty))
				for (const answer of Object.values(answersOf(exercise))) expect(answer).toMatch(/^\d+$/);
});
