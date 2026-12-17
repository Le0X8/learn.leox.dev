import { quizGenerators } from '#lib/trainer/quiz.js';
import { basics } from './basics';
import { records } from './records';
import {
	pick,
	type AnswerFormat,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';

export const hosts = {
	client: 'Requesting host',
	local: 'Local DNS server',
	root: 'Root DNS server',
	tld: 'TLD DNS server',
	authoritative: 'Authoritative DNS server',
	target: 'Target host'
} as const;

export type Host = keyof typeof hosts;
type Mode = 'iterative' | 'recursive';

/** What the local DNS server still has in its cache. */
export type Cached = 'nothing' | 'tld' | 'authoritative' | 'record';

/** Hosts in the order the messages reach them; each step is one arrow. */
export function resolutionPath(mode: Mode, cached: Cached): Host[] {
	const servers = { nothing: 0, tld: 1, authoritative: 2, record: 3 }[cached];
	const asked = (['root', 'tld', 'authoritative'] as const).slice(servers);
	const path: Host[] =
		mode === 'iterative'
			? asked.flatMap((server) => [server, 'local'] as const)
			: [...asked, ...asked.toReversed().slice(1), ...(asked.length ? ['local' as const] : [])];
	return ['client', 'local', ...path, 'client'];
}

const isHost = (name: string): name is Host => Object.hasOwn(hosts, name);

/** The path as entered in the diagram: host names joined by spaces. */
export function parsePath(text: string): Host[] {
	return text.split(' ').filter(isHost);
}

const pathFormat: AnswerFormat = {
	control: 'custom',
	help: 'Draw at least one arrow: click where it starts, then where it ends.',
	normalize(input) {
		const path = parsePath(input);
		return path.length > 1 ? path.join(' ') : null;
	}
};

function diagnose(answer: readonly Host[], wrong: readonly Host[]): string {
	if (wrong[0] !== answer[0]) return 'Arrow 1 starts at the wrong host.';
	const index = answer.findIndex((host, at) => wrong[at] !== host);
	if (index === -1)
		return `The first ${answer.length - 1} arrows are right, but there are too many.`;
	if (index >= wrong.length)
		return `${wrong.length === 2 ? 'Arrow 1 is' : `Arrows 1 to ${wrong.length - 1} are`} right, but the resolution isn't finished.`;
	return `Arrow ${index} goes to the wrong host.`;
}

const clients = [
	'desk12.office.example.com',
	'tablet.library.example.org',
	'laptop.home.example.net'
];
const targets = [
	'shop.example.org',
	'mail.example.de',
	'api.weather.example.net',
	'wiki.example.ch'
];

function cacheText(cached: Cached, tld: string, target: string): string {
	switch (cached) {
		case 'nothing':
			return 'All caches are empty.';
		case 'tld':
			return `The local DNS server has cached the address of the TLD server for .${tld}, nothing else is cached.`;
		case 'authoritative':
			return `The local DNS server has cached the address of the authoritative server for ${target}, nothing else is cached.`;
		case 'record':
			return `The local DNS server has cached the record for ${target}.`;
	}
}

function generateFor(mode: Mode) {
	return (rng: Rng, difficulty: 'easy' | 'medium' | 'hard') => {
		const target = pick(rng, targets);
		const client = pick(rng, clients);
		const tld = target.slice(target.lastIndexOf('.') + 1);
		const options: Record<typeof difficulty, Cached[]> = {
			easy: ['nothing'],
			medium: ['nothing', 'tld'],
			hard: ['nothing', 'tld', 'authoritative', 'record']
		};
		const cached = pick(rng, options[difficulty]);
		const answer = resolutionPath(mode, cached);
		const field: Field = {
			id: 'path',
			label: 'Order of the messages',
			format: pathFormat,
			answer: answer.join(' '),
			diagnose: (wrong) => diagnose(answer, parsePath(wrong))
		};
		return {
			question: `${client} looks up ${target}. Draw the messages of the ${mode} DNS query in order. ${cacheText(cached, tld, target)}`,
			fields: [field],
			explanation: [
				mode === 'iterative'
					? 'Iterative: the local DNS server does all the work. Each server only answers with the next server to ask.'
					: 'Recursive: each server passes the query on to the next one, and the answer travels back the same way.',
				...(cached === 'nothing'
					? []
					: [
							cached === 'record'
								? 'The cached record answers the query, so no other server is asked.'
								: 'The cached address lets the local DNS server skip the servers above it.'
						]),
				`Order: ${answer.map((host) => hosts[host]).join(' → ')}.`,
				'The target host itself is never contacted: its authoritative server knows the address.'
			]
		};
	};
}

export const dnsTrainer: TrainerDefinition<Mode | 'basics' | 'records', never> = {
	slug: 'dns-resolution',
	kinds: {
		iterative: 'Iterative query',
		recursive: 'Recursive query',
		basics: 'How DNS works',
		records: 'Records and name servers'
	},
	difficulties: {
		easy: 'All caches are empty',
		medium: 'The TLD server may be cached',
		hard: 'Anything may be cached'
	},
	targetSeconds: { iterative: 25, recursive: 25, basics: 20, records: 20 },
	generators: {
		iterative: generateFor('iterative'),
		recursive: generateFor('recursive'),
		...quizGenerators<'basics' | 'records'>({ basics, records })
	}
};
