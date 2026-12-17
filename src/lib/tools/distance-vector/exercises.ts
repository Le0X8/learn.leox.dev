import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Difficulty,
	type ExerciseTable,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { equation, ideas } from './ideas';

/** Link costs by router; the same in both directions. */
export type Network = Record<string, Record<string, number>>;

/** `tables[router][destination][neighbor]`: cost to the destination via that neighbor. */
export type Tables = Record<string, Record<string, Record<string, number>>>;

const unreachable = Infinity;

const mapValues = <T, U>(record: Record<string, T>, map: (value: T, key: string) => U) =>
	Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value, key)]));

function buildTables(
	network: Network,
	distance: (neighbor: string, destination: string) => number
): Tables {
	return mapValues(network, (links, router) =>
		Object.fromEntries(
			Object.keys(network)
				.filter((destination) => destination !== router)
				.map((destination) => [
					destination,
					mapValues(links, (cost, neighbor) => cost + distance(neighbor, destination))
				])
		)
	);
}

/** t = 0: every router only knows the links to its neighbors. */
export function initialTables(network: Network): Tables {
	return buildTables(network, (neighbor, destination) =>
		neighbor === destination ? 0 : unreachable
	);
}

/** The neighbor's best known distance, which is what it announces. */
function best(tables: Tables, router: string, destination: string): number {
	return router === destination ? 0 : Math.min(...Object.values(tables[router][destination]));
}

/** All routers exchange their distance vectors once, at the same time. */
export function iterate(network: Network, tables: Tables): Tables {
	return buildTables(network, (neighbor, destination) => best(tables, neighbor, destination));
}

function randomNetwork(rng: Rng, difficulty: Difficulty): Network {
	const routers = ['P', 'Q', 'R', 'S', 'T'].slice(0, difficulty === 'easy' ? 4 : 5);
	const network: Network = Object.fromEntries(routers.map((router) => [router, {}]));
	const maxCost = difficulty === 'hard' ? 15 : 9;
	const connect = (a: string, b: string) => {
		network[a][b] = network[b][a] = int(rng, 1, maxCost);
	};
	// A ring keeps everything connected and gives each router at least two ways out.
	const ring = shuffle(rng, routers);
	ring.forEach((router, index) => connect(router, ring[(index + 1) % ring.length]));
	const unused = routers.flatMap((a) =>
		routers.filter((b) => a < b && !(b in network[a])).map((b) => [a, b] as const)
	);
	const extra = { easy: 0, medium: 1, hard: 2 }[difficulty];
	for (const [a, b] of shuffle(rng, unused).slice(0, extra)) connect(a, b);
	// Same column order everywhere.
	return mapValues(network, (links) =>
		Object.fromEntries(Object.entries(links).sort(([a], [b]) => a.localeCompare(b)))
	);
}

const formatCost = (cost: number) => (cost === unreachable ? '–' : String(cost));

const distance: AnswerFormat = {
	control: 'text',
	help: 'Enter a number in every field, or - if there is no known path.',
	width: 3,
	normalize(input) {
		const text = input.trim().toLowerCase();
		if (['-', '–', '—', '∞', 'inf'].includes(text)) return '–';
		return /^\d{1,4}$/.test(text) ? String(Number(text)) : null;
	}
};

function routerTable(tables: Tables, router: string, answer: boolean): ExerciseTable {
	const neighbors = Object.keys(Object.values(tables[router])[0]);
	return {
		caption: `Router ${router}`,
		head: ['To', ...neighbors.map((neighbor) => `via ${neighbor}`)],
		rows: Object.entries(tables[router]).map(([destination, costs]) => [
			destination,
			...neighbors.map((neighbor) =>
				answer
					? {
							id: `${router}-${destination}-${neighbor}`,
							label: `${router} to ${destination} via ${neighbor}`,
							format: distance,
							answer: formatCost(costs[neighbor])
						}
					: formatCost(costs[neighbor])
			)
		])
	};
}

/** What every router announces: its best distance to each destination. */
function vectorsTable(tables: Tables): ExerciseTable {
	const routers = Object.keys(tables);
	return {
		caption: 'Best known distances at time t',
		head: ['From', ...routers.map((router) => `to ${router}`)],
		rows: routers.map((router) => [
			router,
			...routers.map((destination) => formatCost(best(tables, router, destination)))
		])
	};
}

function explain(network: Network, tables: Tables, router: string): string[] {
	return Object.entries(network[router]).map(([neighbor, cost]) => {
		const sums = Object.keys(network)
			.filter((destination) => destination !== router)
			.map((destination) => {
				const known = best(tables, neighbor, destination);
				return `${destination}: ${cost} + ${formatCost(known)} = ${formatCost(cost + known)}`;
			});
		return `${router} via ${neighbor}: add the link cost ${cost} to the best distances of ${neighbor}. ${sums.join(', ')}.`;
	});
}

function generateFor(rng: Rng, difficulty: Difficulty, answerAll: boolean) {
	const network = randomNetwork(rng, difficulty);
	const time = difficulty === 'hard' ? int(rng, 1, 2) : 1;
	let tables = initialTables(network);
	for (let step = 0; step < time; step++) tables = iterate(network, tables);
	const next = iterate(network, tables);
	const routers = Object.keys(network);
	const asked = answerAll ? routers : [pick(rng, routers)];
	const example = asked[0];
	const [neighbor, cost] = Object.entries(network[example])[0];
	return {
		question: `The routers have exchanged their distance vectors ${time === 1 ? 'once' : 'twice'} and now know these costs. What ${answerAll ? 'do all tables' : `does the table of router ${example}`} look like after the next exchange?`,
		givenTables: routers.map((router) => routerTable(tables, router, false)),
		tables: asked.map((router) => routerTable(next, router, true)),
		hint: vectorsTable(tables),
		solution: vectorsTable(tables),
		explanation: [
			'New cost via a neighbor = link cost to it + its best distance from the old tables (the minimum of its row).',
			`A link cost stands where destination and neighbor are the same: ${example} to ${neighbor} via ${neighbor} is ${cost}.`,
			...asked.flatMap((router) => explain(network, tables, router))
		]
	};
}

type Kind = 'one-router' | 'all-routers' | 'bellman-ford' | 'ideas';

export const distanceVectorTrainer: TrainerDefinition<Kind, ExerciseTable> = {
	slug: 'distance-vector',
	kinds: {
		'one-router': 'Next iteration, one router',
		'all-routers': 'Next iteration, all routers',
		'bellman-ford': 'Choose the best neighbor',
		ideas: 'How changes spread'
	},
	difficulties: {
		easy: '4 routers in a ring',
		medium: '5 routers with 6 links',
		hard: '5 routers with 7 links, higher costs'
	},
	targetSeconds: { 'one-router': 75, 'all-routers': 210, 'bellman-ford': 50, ideas: 25 },
	generators: {
		'one-router': (rng, difficulty) => generateFor(rng, difficulty, false),
		'all-routers': (rng, difficulty) => generateFor(rng, difficulty, true),
		'bellman-ford': equation,
		...quizGenerators<'ideas'>({ ideas })
	}
};
