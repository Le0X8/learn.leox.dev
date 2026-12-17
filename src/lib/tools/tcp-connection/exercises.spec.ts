import { expect, it } from 'vitest';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { connection, estimate, tcpConnectionTrainer } from './exercises';

it('counts SYN and FIN like a byte', () => {
	expect(connection(500, 7000, 80).map(({ seq, ack }) => [seq, ack])).toEqual([
		[500, undefined],
		[7000, 501],
		[501, 7001],
		[501, 7001],
		[7001, 581],
		[581, 7001],
		[7001, 582]
	]);
});

it('estimates the RTT with a weighted average', () => {
	expect(estimate(80, 160)).toBe(90);
	for (const exercise of samples(tcpConnectionTrainer, 'timeout', 'hard')) {
		const start = Number(/RTT of (\d+)/.exec(exercise.question)![1]);
		const result = exercise
			.givenTables![0].rows.filter(([, , repeated]) => repeated === 'no')
			.reduce((current, [, sample]) => estimate(current, parseInt(sample as string)), start);
		expect(answersOf(exercise).estimate).toBe(String(result));
	}
});

it('never allows a negative amount of data', () => {
	for (const difficulty of ['easy', 'medium', 'hard'] as const)
		for (const exercise of samples(tcpConnectionTrainer, 'flow-control', difficulty))
			expect(Number(answersOf(exercise).more)).toBeGreaterThan(0);
});
