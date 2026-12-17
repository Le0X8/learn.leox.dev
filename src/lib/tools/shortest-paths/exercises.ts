import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Difficulty,
	type ExerciseTable,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { wholeNumber, yesNo } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import {
	connects,
	dijkstra,
	follow,
	isUnique,
	neighbors,
	pathTo,
	randomGraph,
	randomTree,
	reachable,
	without,
	type Edge,
	type Graph,
	type Label,
	type Step
} from './graph';

export interface Figure {
	graph: Graph;
	/** Links drawn as broken. */
	failed?: Edge[];
	/** Routers along a highlighted path. */
	path?: string[];
	hideCosts?: boolean;
}

const formatPath = (path: readonly string[]) => path.join(' → ');

const pathFormat: AnswerFormat = {
	control: 'text',
	help: 'Enter the routers in order, such as K-L-M or KLM.',
	normalize(input) {
		const text = input.toUpperCase().replace(/[\s\-–−→>,]/g, '');
		return /^[A-Z]{2,}$/.test(text) ? formatPath([...text]) : null;
	}
};

const router: AnswerFormat = {
	control: 'text',
	help: 'Enter the letter of a router.',
	width: 2,
	normalize: (input) => (/^\s*[a-z]\s*$/i.test(input) ? input.trim().toUpperCase() : null)
};

const unknown = '∞';
const finished = '–';

const labelFormat: AnswerFormat = {
	control: 'text',
	help: 'Enter cost and predecessor like 7K, “-” for finished routers and “inf” for unknown ways.',
	width: 5,
	normalize(input) {
		const text = input.trim().toLowerCase();
		if (/^[-–−]$/.test(text)) return finished;
		if (/^(∞|inf|infinity|oo)$/.test(text)) return unknown;
		const match = /^(\d{1,4})\s*[,;/ ]?\s*([a-z])$/.exec(text);
		return match ? `${Number(match[1])},${match[2].toUpperCase()}` : null;
	}
};

const formatLabel = (label: Label | undefined) =>
	label ? `${label.cost},${label.previous}` : unknown;

const sizes: Record<Difficulty, { columns: number; rows: number; maxCost: number }> = {
	easy: { columns: 3, rows: 2, maxCost: 9 },
	medium: { columns: 4, rows: 2, maxCost: 9 },
	hard: { columns: 3, rows: 3, maxCost: 15 }
};

const graphFor = (rng: Rng, difficulty: Difficulty) => {
	const { columns, rows, maxCost } = sizes[difficulty];
	return randomGraph(rng, columns, rows, maxCost);
};

/** Two routers with a single cheapest path of several links between them. */
function randomRoute(rng: Rng, difficulty: Difficulty) {
	const minimum = difficulty === 'easy' ? 2 : 3;
	for (;;) {
		const graph = graphFor(rng, difficulty);
		const start = pick(rng, graph.nodes).name;
		const { final, steps } = dijkstra(graph, start);
		const targets = graph.nodes
			.map(({ name }) => name)
			.filter((name) => pathTo(final, name).length > minimum && isUnique(graph, final, name));
		if (targets.length) {
			const target = pick(rng, targets);
			return { graph, start, target, steps, final, path: pathTo(final, target) };
		}
	}
}

const costSum = (graph: Graph, path: readonly string[]) =>
	path
		.slice(1)
		.map((name, index) => graph.edges.find((edge) => connects(edge, path[index], name))!.cost)
		.join(' + ');

function routeFields(cost: number, path: readonly string[]): Field[] {
	return [
		{
			id: 'path',
			label: 'Shortest path, such as K-L-M',
			german: 'Kürzester Weg',
			format: pathFormat,
			answer: formatPath(path)
		},
		{ id: 'cost', label: 'Its cost', german: 'Kosten', format: wholeNumber, answer: String(cost) }
	];
}

/** One row per step; `cell` turns an answer into text or a field. */
function stepTable(
	graph: Graph,
	steps: readonly Step[],
	cell: (answer: string, step: number, name?: string) => string | Field
): ExerciseTable {
	const others = graph.nodes.map(({ name }) => name).filter((name) => name !== steps[0].added);
	const isFinal = (name: string, step: number) =>
		steps.slice(0, step + 1).some(({ added }) => added === name);
	return {
		head: ['Step', 'Added', ...others],
		rows: steps.map(({ added, labels }, step) => [
			String(step),
			step ? cell(added, step) : added,
			...others.map((name) =>
				cell(isFinal(name, step) ? finished : formatLabel(labels[name]), step, name)
			)
		])
	};
}

function anotherRoute(
	rng: Rng,
	graph: Graph,
	next: Record<string, string>,
	existing: readonly string[],
	conflicting: boolean
): string[] | undefined {
	const target = existing[existing.length - 1];
	if (!conflicting) {
		const starts = graph.nodes.map(({ name }) => name).filter((name) => !existing.includes(name));
		// Joins the existing route, or never meets it.
		return starts.length ? follow(next, pick(rng, starts)) : undefined;
	}
	for (const from of shuffle(rng, existing.slice(0, -1))) {
		const rest = without(graph, from);
		const ways = neighbors(graph, from).filter(
			({ name }) => name !== next[from] && reachable(rest, name).has(target)
		);
		if (ways.length) {
			const { final } = dijkstra(rest, pick(rng, ways).name);
			return [from, ...pathTo(final, target)];
		}
	}
	return undefined;
}

type Kind = 'path' | 'failure' | 'dijkstra' | 'read-table' | 'forwarding' | 'ideas';

export const shortestPathTrainer: TrainerDefinition<Kind, Figure> = {
	slug: 'shortest-paths',
	kinds: {
		path: 'Find the shortest path',
		failure: 'Reroute after failures',
		dijkstra: 'Run Dijkstra’s algorithm',
		'read-table': 'Read a finished table',
		forwarding: 'Fill in forwarding tables',
		ideas: 'How routing works'
	},
	difficulties: {
		easy: '4 to 6 routers',
		medium: '5 to 8 routers',
		hard: '6 to 9 routers, higher costs'
	},
	targetSeconds: {
		path: 35,
		failure: 40,
		dijkstra: 120,
		'read-table': 30,
		forwarding: 45,
		ideas: 25
	},
	generators: {
		path(rng, difficulty) {
			const { graph, start, target, final, path } = randomRoute(rng, difficulty);
			return {
				question: `Which path from ${start} to ${target} has the lowest cost?`,
				figure: { graph },
				fields: routeFields(final[target].cost, path),
				solution: { graph, path },
				explanation: [
					`${formatPath(path)} costs ${costSum(graph, path)} = ${final[target].cost}.`,
					'Only the sum of the costs matters, not the number of links.'
				]
			};
		},

		failure(rng, difficulty) {
			for (;;) {
				const { graph, start, target, path } = randomRoute(rng, difficulty);
				const used = graph.edges.filter((edge) =>
					path.slice(1).some((name, index) => connects(edge, path[index], name))
				);
				const failed = [pick(rng, used)];
				if (difficulty !== 'easy')
					failed.push(
						pick(
							rng,
							graph.edges.filter((edge) => edge !== failed[0])
						)
					);
				const rest = { ...graph, edges: graph.edges.filter((edge) => !failed.includes(edge)) };
				const { final } = dijkstra(rest, start);
				if (!(target in final) || !isUnique(rest, final, target)) continue;
				const detour = pathTo(final, target);
				const links = failed.map(({ a, b }) => `${a}–${b}`).join(' and ');
				return {
					question: `The dashed ${failed.length > 1 ? 'links' : 'link'} ${links} failed. What is now the cheapest path from ${start} to ${target}?`,
					figure: { graph, failed },
					fields: routeFields(final[target].cost, detour),
					solution: { graph, failed, path: detour },
					explanation: [
						`Before, the cheapest path was ${formatPath(path)}, but it uses a failed link.`,
						`Of all remaining paths, ${formatPath(detour)} is the cheapest: ${costSum(graph, detour)} = ${final[target].cost}.`
					]
				};
			}
		},

		dijkstra(rng, difficulty) {
			const count = { easy: 4, medium: 5, hard: 6 }[difficulty];
			let graph: Graph;
			do {
				graph = randomGraph(rng, Math.ceil(count / 2), 2, difficulty === 'hard' ? 12 : 9);
				if (graph.nodes.length > count) graph = without(graph, pick(rng, graph.nodes).name);
			} while (reachable(graph, graph.nodes[0].name).size < count);
			const start = pick(rng, graph.nodes).name;
			const { steps, final } = dijkstra(graph, start);
			// In the last step, everything is finished.
			const shown = steps.slice(0, -1);
			return {
				question: `Run Dijkstra’s algorithm from ${start}. Enter cost and predecessor (Vorgänger) like 7K, “-” for routers that are finished, and “inf” if no way is known yet. If costs are equal, the alphabetically first router is added next, and a known predecessor stays.`,
				figure: { graph },
				tables: [
					stepTable(graph, shown, (answer, step, name) => ({
						id: name ? `${step}-${name}` : `added-${step}`,
						label: name ? `Step ${step}, way to ${name}` : `Router added in step ${step}`,
						format: name ? labelFormat : router,
						answer
					}))
				],
				explanation: [
					`Step 0: ${start} only knows its direct neighbors.`,
					...shown.slice(1).map(({ added, labels }, index) => {
						const improved = Object.entries(labels)
							.filter(([name]) => labels[name] !== shown[index].labels[name])
							.map(([name, label]) => `${name} = ${label.cost}`);
						return `Step ${index + 1}: ${added} is the closest remaining router with ${final[added].cost}. ${improved.length ? `Via ${added}, there are better ways: ${improved.join(', ')}.` : 'It improves nothing.'}`;
					}),
					`The last router, ${steps[steps.length - 1].added}, cannot improve anything anymore.`
				]
			};
		},

		'read-table'(rng, difficulty) {
			const { graph, start, target, steps, final, path } = randomRoute(rng, difficulty);
			return {
				question: `Dijkstra’s algorithm ran from ${start}. Each cell contains cost and predecessor. Which path leads to ${target}, and what does it cost?`,
				givenTables: [stepTable(graph, steps.slice(0, -1), (answer) => answer)],
				fields: routeFields(final[target].cost, path),
				solution: { graph, path },
				explanation: [
					`The last value in column ${target} is ${formatLabel(final[target])}, so the cost is ${final[target].cost}.`,
					`Go backwards from predecessor to predecessor: ${[...path].reverse().join(' ← ')}.`
				]
			};
		},

		forwarding(rng, difficulty) {
			for (;;) {
				const graph = graphFor(rng, difficulty);
				const targets = shuffle(
					rng,
					graph.nodes.map(({ name }) => name)
				).slice(0, difficulty === 'easy' ? 1 : 2);
				const trees = targets.map((target) => randomTree(rng, graph, target));
				const routes = trees.map(
					(next) =>
						shuffle(
							rng,
							graph.nodes.map(({ name }) => follow(next, name))
						).find((route) => route.length >= 3 && route.length <= 5) ?? []
				);
				if (routes.some((route) => !route.length)) continue;
				const extra = anotherRoute(rng, graph, trees[0], routes[0], rng() < 0.5);
				if (!extra) continue;
				const conflict = extra
					.slice(0, -1)
					.find(
						(name, index) =>
							routes[0].includes(name) &&
							routes[0][routes[0].indexOf(name) + 1] !== extra[index + 1]
					);
				const entries = routes
					.flatMap((route) =>
						route.slice(0, -1).map((from, index) => ({
							from,
							to: route[route.length - 1],
							next: route[index + 1]
						}))
					)
					.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
				return {
					question: `Packets should take ${routes.length > 1 ? 'these routes' : 'this route'}: ${routes.map(formatPath).join(' and ')}. Which next hops do the routers need? Would the same tables also allow ${formatPath(extra)}, if further entries are added where they are missing?`,
					figure: { graph, hideCosts: true },
					tables: [
						{
							head: ['Router', 'Destination', 'Next hop'],
							rows: entries.map(({ from, to, next }) => [
								from,
								to,
								{
									id: `${from}-${to}`,
									label: `Next hop of ${from} for destination ${to}`,
									format: router,
									answer: next
								}
							])
						}
					],
					fields: [
						{
							id: 'extra',
							label: `Is ${formatPath(extra)} possible as well?`,
							format: yesNo,
							answer: conflict ? 'no' : 'yes'
						}
					],
					explanation: [
						'A router only knows the next hop for each destination, not the rest of the route.',
						conflict
							? `${conflict} would need two different next hops for ${targets[0]}. It only looks at the destination (Ziel), not at where a packet came from.`
							: `No router would need two different next hops for ${targets[0]}, so both routes can exist side by side.`
					]
				};
			}
		},

		...quizGenerators<'ideas'>({
			ideas: {
				easy: [
					{
						text: 'What does a router look at to choose the outgoing link of a packet?',
						answer: 'The destination address',
						wrong: ['The source address', 'The destination port', 'The size of the packet'],
						why: 'The forwarding table (Weiterleitungstabelle) maps destinations to outgoing links. Everything else is ignored.'
					},
					{
						text: 'What does Dijkstra’s algorithm need to know before it starts?',
						correct: [
							'All links of the network',
							'The cost of every link',
							'The router to start from'
						],
						wrong: ['The distance tables of the neighbors', 'The number of packets on each link'],
						why: 'Link state protocols send this information to all routers. Exchanging distance tables with neighbors belongs to distance vector routing.'
					},
					{
						text: 'In a table of Dijkstra’s algorithm, what does the predecessor of a router tell?',
						answer: 'The last router before it on the best known path',
						wrong: [
							'The router that is added in the next step',
							'The first router after the start on the best path',
							'The neighbor with the cheapest link to it'
						],
						why: 'Following the predecessors (Vorgänger) back to the start yields the complete path.'
					}
				],
				medium: [
					{
						text: 'Which router does Dijkstra’s algorithm add next?',
						answer: 'The unfinished one with the lowest total cost',
						wrong: [
							'The unfinished one with the cheapest single link',
							'The unfinished one with the fewest hops',
							'Any neighbor of the router added last'
						],
						why: 'What counts is the cost from the start. All other ways to this router lead through routers that are farther away.'
					},
					{
						text: 'Which statements fit link state routing, in contrast to distance vector routing?',
						correct: [
							'Every router knows all links of the network',
							'Every router runs Dijkstra’s algorithm itself',
							'Link costs are sent to all routers'
						],
						wrong: [
							'Routers only exchange their distances with neighbors',
							'Routers know the next hop, but not the rest of the path'
						],
						why: 'Link state floods all link costs, so every router can calculate complete paths. Distance vector only exchanges results with direct neighbors.'
					},
					{
						text: 'A link fails that is not part of the shortest path from K to N. How does this path change?',
						answer: 'Not at all',
						wrong: [
							'It gets more expensive',
							'It gets cheaper',
							'It depends on the cost of the link'
						],
						why: 'A failure only removes alternatives. The shortest path still exists and was already cheaper than all others.'
					}
				],
				hard: [
					{
						text: 'What goes wrong if a link has a negative cost?',
						answer: 'A finished router might still get a cheaper path',
						wrong: [
							'The algorithm would not find any path',
							'The start would no longer have the distance 0',
							'Only the order of the steps would change'
						],
						why: 'The algorithm relies on longer ways never being cheaper. With negative costs, its early decisions can be wrong.'
					},
					{
						text: 'The shortest path from J to N leads through L. What follows for the path from L to N?',
						answer: 'Its part of that path is a shortest path, too',
						wrong: [
							'It may use a different, cheaper way',
							'It has the fewest hops of all ways',
							'Nothing, it has to be computed separately'
						],
						why: 'If there were a cheaper way from L, the path from J could use it as well. This is why routers only need the next hop.'
					},
					{
						text: 'Which changes of all link costs never change which paths are shortest?',
						correct: ['Doubling every cost', 'Dividing every cost by 10'],
						wrong: [
							'Adding 2 to every cost',
							'Setting every cost to 1',
							'Subtracting the smallest cost from every cost'
						],
						why: 'Multiplying scales all paths equally. Adding or subtracting a constant affects paths with many links more than those with few.'
					},
					(rng) => {
						const routers = int(rng, 7, 30);
						return {
							text: `How many routers does Dijkstra’s algorithm add after the start until all shortest paths in a connected network with ${routers} routers are known?`,
							answer: String(routers - 1),
							wrong: [
								String(routers + 1),
								String(routers * 2),
								String((routers * (routers - 1)) / 2)
							],
							why: 'Every step makes the distance of exactly one more router final.'
						};
					}
				]
			}
		})
	}
};
