import { int, pick, shuffle, type Rng } from '#lib/trainer/exercise.js';

export interface Node {
	name: string;
	/** Relative to the drawing, 0 to 1. */
	x: number;
	y: number;
}

export interface Edge {
	a: string;
	b: string;
	cost: number;
}

/** Nodes are sorted by name. */
export interface Graph {
	nodes: Node[];
	edges: Edge[];
}

const names = ['J', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S'];

export const connects = (edge: Edge, a: string, b: string) =>
	(edge.a === a && edge.b === b) || (edge.a === b && edge.b === a);

export function neighbors({ edges }: Pick<Graph, 'edges'>, name: string) {
	return edges
		.filter(({ a, b }) => a === name || b === name)
		.map(({ a, b, cost }) => ({ name: a === name ? b : a, cost }));
}

export function reachable(graph: Pick<Graph, 'edges'>, start: string): Set<string> {
	const seen = new Set([start]);
	// Sets also iterate over what is added meanwhile.
	for (const node of seen) for (const { name } of neighbors(graph, node)) seen.add(name);
	return seen;
}

/** Removes a router along with its links. */
export const without = ({ nodes, edges }: Graph, removed: string): Graph => ({
	nodes: nodes.filter(({ name }) => name !== removed),
	edges: edges.filter(({ a, b }) => a !== removed && b !== removed)
});

/** A connected graph that can be drawn without crossing links. */
export function randomGraph(rng: Rng, columns: number, rows: number, maxCost: number): Graph {
	const labels = shuffle(rng, names.slice(0, columns * rows));
	const at = (column: number, row: number) => labels[row * columns + column];
	const nodes = labels
		.map((name, index) => ({
			name,
			x: (0.5 + (index % columns) + (rng() - 0.5) * 0.3) / columns,
			y: (0.5 + Math.floor(index / columns) + (rng() - 0.5) * 0.3) / rows
		}))
		.sort((a, b) => a.name.localeCompare(b.name));

	const pairs: [string, string][] = [];
	for (let row = 0; row < rows; row++)
		for (let column = 0; column < columns; column++) {
			const right = column + 1 < columns;
			const below = row + 1 < rows;
			if (right) pairs.push([at(column, row), at(column + 1, row)]);
			if (below) pairs.push([at(column, row), at(column, row + 1)]);
			if (right && below)
				pairs.push(
					rng() < 0.5
						? [at(column, row), at(column + 1, row + 1)]
						: [at(column + 1, row), at(column, row + 1)]
				);
		}
	let edges = pairs.map(([a, b]) => ({ a, b, cost: int(rng, 1, maxCost) }));

	// Thin it out, but leave every router two ways out.
	const target = Math.ceil(labels.length * 1.4);
	for (const edge of shuffle(rng, edges)) {
		if (edges.length <= target) break;
		const rest = edges.filter((other) => other !== edge);
		const stillFine =
			[edge.a, edge.b].every((name) => neighbors({ edges: rest }, name).length >= 2) &&
			reachable({ edges: rest }, edge.a).size === labels.length;
		if (stillFine) edges = rest;
	}
	return { nodes, edges };
}

export interface Label {
	cost: number;
	previous: string;
}

export interface Step {
	/** Router whose distance became final in this step. */
	added: string;
	/** Best known ways to all routers that aren't final yet; missing if none is known. */
	labels: Record<string, Label>;
}

/** Ties: alphabetical order decides which router is next, and the older predecessor stays. */
export function dijkstra(graph: Graph, start: string) {
	const steps: Step[] = [];
	const final: Record<string, Label> = { [start]: { cost: 0, previous: start } };
	let labels: Record<string, Label> = {};
	let current = start;
	for (;;) {
		labels = { ...labels };
		for (const { name, cost } of neighbors(graph, current)) {
			const total = final[current].cost + cost;
			if (!(name in final) && (!(name in labels) || total < labels[name].cost))
				labels[name] = { cost: total, previous: current };
		}
		steps.push({ added: current, labels });
		const next = Object.entries(labels).sort(
			([a, x], [b, y]) => x.cost - y.cost || a.localeCompare(b)
		)[0];
		if (!next) return { steps, final };
		current = next[0];
		final[current] = next[1];
		labels = Object.fromEntries(Object.entries(labels).filter(([name]) => name !== current));
	}
}

export function pathTo(final: Record<string, Label>, target: string): string[] {
	const path = [target];
	while (final[path[0]].previous !== path[0]) path.unshift(final[path[0]].previous);
	return path;
}

/** Whether there is exactly one cheapest path. */
export function isUnique(graph: Graph, final: Record<string, Label>, target: string): boolean {
	return pathTo(final, target)
		.slice(1)
		.every(
			(name) =>
				neighbors(graph, name).filter(
					(neighbor) => final[neighbor.name].cost + neighbor.cost === final[name].cost
				).length === 1
		);
}

/** For every router the next one on some way to `target`, without loops. */
export function randomTree(rng: Rng, graph: Graph, target: string): Record<string, string> {
	const next: Record<string, string> = {};
	const done = [target];
	while (done.length < graph.nodes.length) {
		const options = done.flatMap((from) =>
			neighbors(graph, from)
				.filter(({ name }) => !done.includes(name))
				.map(({ name }) => [name, from] as const)
		);
		const [name, from] = pick(rng, options);
		next[name] = from;
		done.push(name);
	}
	return next;
}

export function follow(next: Record<string, string>, start: string): string[] {
	const path = [start];
	while (path[path.length - 1] in next) path.push(next[path[path.length - 1]]);
	return path;
}
