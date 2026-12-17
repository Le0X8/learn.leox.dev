import type { Difficulty } from '#lib/trainer/exercise.js';
import { classify, type QuestionSource } from '#lib/trainer/quiz.js';

const types = ['A', 'AAAA', 'NS', 'CNAME', 'MX'] as const;

/** Name servers, types of records and messages. */
export const records: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		...classify('Which type of record (Resource Record) is it?', types, [
			{
				text: 'It leads from a host name to an IPv4 address.',
				answer: 'A',
				why: 'A stands for address.'
			},
			{
				text: 'It names the mail server of a domain.',
				answer: 'MX',
				why: 'MX stands for mail exchange. So mail can go to another server than the website.'
			}
		]),
		{
			text: 'In which direction is a name such as `lab.example.org` resolved?',
			answer: 'From right to left, starting with `org`',
			wrong: [
				'From left to right, starting with `lab`',
				'From the middle, starting with `example`',
				'In no particular order'
			],
			why: 'The names form a tree (Baum). The root knows the servers for `org`, and these know the ones for `example.org`.'
		},
		{
			text: 'Why isn’t there just one DNS server for the whole world?',
			correct: [
				'If it failed, no name could be resolved',
				'It would have to answer far too many queries',
				'It would be far away for many users'
			],
			wrong: ['A server can only store names of one country'],
			why: 'Maintaining it would be hard as well. So DNS is a distributed database (verteilte Datenbank), and no server knows everything.'
		}
	],
	medium: [
		...classify('Which type of record (Resource Record) is it?', types, [
			{
				text: '`www.example.net` is only another name for `web7.example.net`.',
				answer: 'CNAME',
				why: 'The canonical name is the actual name behind an alias.'
			},
			{
				text: 'It names the server that is responsible for `example.org`.',
				answer: 'NS',
				why: 'NS stands for name server. With such records, a server passes on to the next one.'
			},
			{
				text: 'It leads from a host name to an address with 128 bits.',
				answer: 'AAAA',
				why: 'IPv6 addresses are four times as long as IPv4 addresses, hence the four letters.'
			}
		]),
		{
			text: 'Which statements about authoritative name servers (autoritative Nameserver) are true?',
			correct: [
				'They manage the records of their own domain',
				'Their answers don’t come from a cache'
			],
			wrong: [
				'Every Internet provider needs one for each customer',
				'They know the addresses of all hosts'
			],
			why: 'A local DNS server, on the other hand, belongs to a provider or company, asks others and stores the answers.'
		}
	],
	hard: [
		{
			text: 'What does the TTL of a DNS record determine?',
			answer: 'How long caches may keep it',
			wrong: [
				'How many servers may pass it on',
				'How long the domain is registered',
				'How long a query may take'
			],
			why: 'With a short TTL, changes spread quickly, but there are more queries. The TTL of IP counts routers instead.'
		},
		{
			text: 'How does a DNS client assign an answer to its query?',
			answer: 'Both contain the same identification number',
			wrong: [
				'Answers arrive in the order of the queries',
				'The answer contains the time of the query',
				'Every query uses a connection of its own'
			],
			why: 'The number has 16 bits. UDP promises no order, so it is needed if several queries are open.'
		},
		{
			text: 'Which information is in the flags of a DNS message?',
			correct: [
				'Whether it is a query or an answer',
				'Whether recursion is desired',
				'Whether the answer comes from an authoritative server'
			],
			wrong: ['Which addresses belong to the name', 'Which route the message takes'],
			why: 'Queries and answers have the same format. Addresses are in the records that follow the header.'
		},
		{
			text: 'There are only 13 names of root servers. Why don’t they collapse under the load?',
			answer: 'There are many copies of each, and caches answer most queries',
			wrong: [
				'Root servers are only asked by other root servers',
				'Root servers answer only one query per user and day',
				'Each one is responsible for the names of certain countries'
			],
			why: 'Hundreds of machines share these addresses (anycast), and local servers already know the TLD servers from earlier queries.'
		}
	]
};
