import { int, pick, type Difficulty, type Generator } from '#lib/trainer/exercise.js';
import { choice, wholeNumber } from '#lib/trainer/formats.js';
import type { QuestionSource } from '#lib/trainer/quiz.js';

/** Best way through one of the neighbors, or undefined if two are equally good. */
export function bellmanFord(links: readonly number[], distances: readonly number[]) {
	const sums = links.map((cost, index) => cost + distances[index]);
	const cost = Math.min(...sums);
	const via = sums.indexOf(cost);
	return sums.lastIndexOf(cost) === via ? { cost, via, sums } : undefined;
}

/** One router, its neighbors and what they announce. */
export const equation: Generator<'bellman-ford', never> = (rng, difficulty) => {
	const neighbors = ['P', 'Q', 'R', 'S'].slice(0, { easy: 2, medium: 3, hard: 4 }[difficulty]);
	const destinations = ['X', 'Y', 'Z'].slice(0, difficulty === 'easy' ? 2 : 3);
	const max = difficulty === 'hard' ? 30 : 12;
	const links = neighbors.map(() => int(rng, 1, max));
	// On hard, the cost of a link changes before the calculation.
	const changed = difficulty === 'hard' ? int(rng, 0, neighbors.length - 1) : -1;
	const before = [...links];
	if (changed >= 0) links[changed] += pick(rng, [4, 7, 9, 15]);
	const columns = destinations.map(() => {
		for (;;) {
			const distances = neighbors.map(() => int(rng, 1, max));
			const best = bellmanFord(links, distances);
			if (best) return { distances, best };
		}
	});
	const via = choice(neighbors);
	return {
		question: `Router M knows the costs to its neighbors and gets these distance vectors from them.${
			changed >= 0
				? ` Then the link to ${neighbors[changed]} gets more expensive: ${links[changed]} instead of ${before[changed]}.`
				: ''
		} What are the lowest costs from M, and through which neighbor does it send packets?`,
		givenTables: [
			{
				head: [
					'Neighbor',
					'Link cost from M',
					...destinations.map((name) => `Distance to ${name}`)
				],
				rows: neighbors.map((name, index) => [
					name,
					String(before[index]),
					...columns.map(({ distances }) => String(distances[index]))
				])
			}
		],
		fields: destinations.flatMap((name, index) => [
			{
				id: `cost-${name}`,
				label: `Cost from M to ${name}`,
				format: wholeNumber,
				answer: String(columns[index].best.cost),
				diagnose: (wrong: string) =>
					wrong === String(Math.min(...columns[index].distances))
						? 'The cost of the link to the neighbor has to be added.'
						: undefined
			},
			{
				id: `via-${name}`,
				label: `Next router towards ${name}`,
				format: via,
				answer: neighbors[columns[index].best.via]
			}
		]),
		explanation: [
			'Bellman-Ford equation: the lowest cost to a destination is the minimum over all neighbors of link cost + distance of the neighbor.',
			...destinations.map((name, index) => {
				const { best, distances } = columns[index];
				const sums = neighbors.map(
					(neighbor, at) => `${links[at]} + ${distances[at]} = ${best.sums[at]} via ${neighbor}`
				);
				return `${name}: ${sums.join(', ')}. The minimum is ${best.cost}.`;
			})
		]
	};
};

export const ideas: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		{
			text: 'What does a router with distance vector routing send to its neighbors?',
			answer: 'Its own lowest costs to all destinations',
			wrong: [
				'A map of the whole network',
				'The costs of its links to all routers',
				'The complete paths to all destinations'
			],
			why: 'Neighbors add the cost of their link to it. Nobody knows the whole network.'
		},
		{
			text: 'When does a router send its distance vector again?',
			answer: 'When a lowest cost has changed',
			wrong: [
				'When it forwards a packet to a neighbor',
				'When a new computer is turned on',
				'When its memory is full'
			],
			why: 'If nothing changes anymore, the algorithm comes to rest by itself.'
		},
		{
			text: 'Which statements about distance vector routing are true?',
			correct: ['It is decentralized (dezentral)', 'Routers only talk to their neighbors'],
			wrong: [
				'Every router has to know the whole topology',
				'A central server calculates all tables'
			],
			why: 'Link state routing is the counterpart: there, all routers learn all link costs.'
		}
	],
	medium: [
		{
			text: 'Which events make a router calculate its distance vector again?',
			correct: ['The cost of one of its links changes', 'A neighbor sends a new distance vector'],
			wrong: [
				'A packet arrives for an unknown host',
				'A router that isn’t a neighbor gets a new link'
			],
			why: 'It only learns about distant changes when they reach a neighbor and change its vector.'
		},
		{
			text: 'A link gets much cheaper. How does this news spread with distance vectors?',
			answer: 'Quickly, by at most one hop with every exchange',
			wrong: [
				'Slowly, as all routers have to agree first',
				'At once, as all routers get a message directly',
				'Not at all, as only failures are reported'
			],
			why: 'Good news travels fast: every router takes over the lower cost as soon as it hears of it.'
		},
		{
			text: 'M can reach X via P at 3 + 9 and via Q at 8 + 2. What does M announce to its neighbors?',
			answer: 'X at a cost of 10',
			wrong: ['X at a cost of 12', 'X at a cost of 2', 'X at costs of 10 and 12'],
			why: 'It only announces the minimum, without saying which neighbor it uses.'
		}
	],
	hard: [
		{
			text: 'A link fails, and two routers keep raising their cost to a destination step by step. What is this called?',
			answer: 'Count to infinity',
			wrong: ['Longest prefix match', 'Slow start', 'Broadcast storm'],
			why: 'Each one believes that the other still has a way, which in fact leads through itself.'
		},
		{
			text: 'What causes the problem that bad news travels slowly?',
			answer: 'Routers can’t see if a path leads through themselves',
			wrong: [
				'Messages about failures are sent with the lowest priority',
				'A router may only raise a cost once every hour',
				'Routers with a failed link can’t send anything anymore'
			],
			why: 'It only sees the costs, not the path. BGP includes the whole path for this reason.'
		},
		{
			text: 'What happens to packets while two routers each send them to the other one?',
			answer: 'They go back and forth until their TTL has run out',
			wrong: [
				'They are stored until the tables are right again',
				'They are sent back to the original sender',
				'They are sent through all other links'
			],
			why: 'This is a routing loop (Schleife). It adds to the load exactly when the network has a problem.'
		},
		{
			text: 'With poisoned reverse, M uses Q for its way to X. Which statements are true?',
			correct: [
				'M tells Q that its cost to X is infinite',
				'M tells its other neighbors its real cost to X'
			],
			wrong: ['M tells nobody about its way to X', 'It prevents loops of any number of routers'],
			why: 'So Q never tries to reach X through M. Loops of three or more routers are still possible.'
		}
	]
};
