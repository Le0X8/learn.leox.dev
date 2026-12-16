import { describe, expect, it } from 'vitest';
import { levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { shortestPathTrainer } from './exercises';
import { connects, dijkstra, isUnique, pathTo, reachable, type Graph } from './graph';

const graph: Graph = {
	nodes: ['J', 'K', 'L', 'M'].map((name) => ({ name, x: 0, y: 0 })),
	edges: [
		{ a: 'J', b: 'K', cost: 7 },
		{ a: 'J', b: 'L', cost: 2 },
		{ a: 'K', b: 'L', cost: 4 },
		{ a: 'K', b: 'M', cost: 1 }
	]
};

it('runs Dijkstra step by step', () => {
	const { steps, final } = dijkstra(graph, 'J');
	expect(steps.map(({ added }) => added)).toEqual(['J', 'L', 'K', 'M']);
	expect(steps[0].labels).toEqual({
		K: { cost: 7, previous: 'J' },
		L: { cost: 2, previous: 'J' }
	});
	expect(steps[1].labels).toEqual({ K: { cost: 6, previous: 'L' } });
	expect(pathTo(final, 'M')).toEqual(['J', 'L', 'K', 'M']);
	expect(final.M.cost).toBe(7);
});

it('recognizes equally cheap paths', () => {
	expect(isUnique(graph, dijkstra(graph, 'J').final, 'M')).toBe(true);
	const tie = { ...graph, edges: graph.edges.with(0, { a: 'J', b: 'K', cost: 6 }) };
	expect(isUnique(tie, dijkstra(tie, 'J').final, 'M')).toBe(false);
});

/** All simple paths, as an independent check. */
function cheapest(graph: Graph, at: string, target: string, seen: string[] = []): number {
	if (at === target) return 0;
	return Math.min(
		...graph.edges
			.filter(({ a, b }) => a === at || b === at)
			.map(({ a, b, cost }) => ({ next: a === at ? b : a, cost }))
			.filter(({ next }) => !seen.includes(next))
			.map(({ next, cost }) => cost + cheapest(graph, next, target, [...seen, at]))
	);
}

describe.each(levels)('%s', (level) => {
	it.each(['path', 'failure'] as const)('%s: no other path is cheaper', (kind) => {
		for (const exercise of samples(shortestPathTrainer, kind, level)) {
			const { graph, failed = [] } = exercise.figure!;
			const working = { ...graph, edges: graph.edges.filter((edge) => !failed.includes(edge)) };
			expect(reachable(graph, graph.nodes[0].name).size).toBe(graph.nodes.length);
			const { path, cost } = answersOf(exercise);
			const routers = path.split(' → ');
			const sum = routers.slice(1).reduce((total, name, index) => {
				const edge = working.edges.find((edge) => connects(edge, routers[index], name));
				return total + edge!.cost;
			}, 0);
			expect(String(sum)).toBe(cost);
			expect(cheapest(working, routers[0], routers.at(-1)!)).toBe(sum);
		}
	});

	it('forwarding: both answers about the additional route occur', () => {
		const answers = samples(shortestPathTrainer, 'forwarding', level).map(
			(exercise) => answersOf(exercise).extra
		);
		expect(new Set(answers)).toEqual(new Set(['yes', 'no']));
	});
});

it('accepts usual ways to write paths and labels', () => {
	const { fields } = samples(shortestPathTrainer, 'path', 'easy')[0];
	for (const text of ['k-l-m', 'KLM', 'K → L → M', 'k, l, m'])
		expect(fields![0].format.normalize(text)).toBe('K → L → M');
	const { tables } = samples(shortestPathTrainer, 'dijkstra', 'easy')[0];
	const cell = tables![0].rows[1][2];
	if (typeof cell === 'string') throw new Error('expected a field');
	for (const text of ['7K', '7,k', '7 K', '07/k']) expect(cell.format.normalize(text)).toBe('7,K');
	expect(cell.format.normalize('inf')).toBe('∞');
	expect(cell.format.normalize('-')).toBe('–');
	expect(cell.format.normalize('7')).toBe(null);
});
