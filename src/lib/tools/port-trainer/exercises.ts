import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { wholeNumber } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

interface Segment {
	sourceIp: string;
	sourcePort: number;
	targetIp: string;
	targetPort: number;
}

const address: AnswerFormat = {
	control: 'text',
	help: 'Enter IP addresses like 10.1.2.3 and ports as whole numbers.',
	width: 14,
	normalize(input) {
		const text = input.trim();
		return /^\d{1,3}(\.\d{1,3}){3}$/.test(text) ? text.split('.').map(Number).join('.') : null;
	}
};

const services = [
	{ name: 'web', port: 443 },
	{ name: 'mail', port: 25 },
	{ name: 'SSH', port: 22 },
	{ name: 'printer', port: 631 }
];

const randomHost = (rng: Rng, net: string) => `${net}.${int(rng, 2, 250)}`;
const randomPort = (rng: Rng) => int(rng, 49152, 65535);
const cells = ({ sourceIp, sourcePort, targetIp, targetPort }: Segment) => [
	sourceIp,
	String(sourcePort),
	targetIp,
	String(targetPort)
];

/** A UDP socket is identified by its own address and port, a TCP connection by all four values. */
export function countSockets(segments: readonly Segment[], protocol: 'udp' | 'tcp'): number {
	return new Set(
		segments.map((segment) =>
			protocol === 'udp' ? `${segment.targetIp}:${segment.targetPort}` : cells(segment).join(':')
		)
	).size;
}

const head = ['', 'Source IP', 'Source port', 'Destination IP', 'Destination port'];

type Kind = 'replies' | 'sockets' | 'ideas';

export const portTrainer: TrainerDefinition<Kind, never> = {
	slug: 'port-trainer',
	kinds: {
		replies: 'Ports and addresses of replies',
		sockets: 'Count the sockets',
		ideas: 'How demultiplexing works'
	},
	difficulties: {
		easy: 'One client or few segments',
		medium: 'Several clients',
		hard: 'Equal ports on different hosts'
	},
	targetSeconds: { replies: 40, sockets: 35, ideas: 25 },
	generators: {
		replies(rng, difficulty) {
			const count = { easy: 1, medium: 2, hard: 3 }[difficulty];
			const server = randomHost(rng, '198.51.100');
			const { name, port } = pick(rng, services);
			const shared = randomPort(rng);
			const segments = Array.from({ length: count }, (): Segment => ({
				sourceIp: randomHost(rng, '203.0.113'),
				sourcePort: difficulty === 'hard' ? shared : randomPort(rng),
				targetIp: server,
				targetPort: port
			}));
			const row = (segment: Segment, index: number): (string | Field)[] => {
				const name = `reply ${index + 1}`;
				const field = (id: string, label: string, format: AnswerFormat, answer: string) => ({
					id: `${id}-${index}`,
					label: `${label} of ${name}`,
					format,
					answer
				});
				return [
					`Reply ${index + 1}`,
					field('source-ip', 'Source IP', address, segment.targetIp),
					field('source-port', 'Source port', wholeNumber, String(segment.targetPort)),
					field('target-ip', 'Destination IP', address, segment.sourceIp),
					field('target-port', 'Destination port', wholeNumber, String(segment.sourcePort))
				];
			};
			return {
				question: `${name === 'SSH' ? 'An' : 'A'} ${name} server receives ${count > 1 ? 'these segments' : 'this segment'}. Which addresses and ports do its replies carry?`,
				givenTables: [
					{
						head,
						rows: segments.map((segment, index) => [`Request ${index + 1}`, ...cells(segment)])
					}
				],
				tables: [{ head, rows: segments.map(row) }],
				explanation: [
					'Source (Quelle) and destination (Ziel) swap places, for the IP addresses as well as for the ports.',
					...(difficulty === 'hard'
						? [
								'Clients choose their source ports independently, so equal ones are no problem: the server tells the clients apart by their IP addresses.'
							]
						: [])
				]
			};
		},

		sockets(rng, difficulty) {
			const server = randomHost(rng, '198.51.100');
			const ports = shuffle(rng, services)
				.slice(0, difficulty === 'easy' ? 1 : 2)
				.map(({ port }) => port);
			const hosts = [1, 2, 3].map((start) => `203.0.113.${start * 60 + int(rng, 0, 50)}`);
			const sourcePorts = [randomPort(rng), randomPort(rng)];
			const distinct = { easy: 3, medium: 4, hard: 5 }[difficulty];
			const all = hosts.flatMap((sourceIp) =>
				sourcePorts.flatMap((sourcePort) =>
					ports.map((targetPort) => ({ sourceIp, sourcePort, targetIp: server, targetPort }))
				)
			);
			const chosen = shuffle(rng, all).slice(0, distinct);
			const repeats = difficulty === 'easy' ? 1 : 2;
			const segments = shuffle(rng, [...chosen, ...chosen.slice(0, repeats)]);
			const tcp = countSockets(segments, 'tcp');
			const udp = countSockets(segments, 'udp');
			return {
				question:
					'A server receives these segments. To how many different sockets are they delivered, with UDP and with TCP?',
				givenTables: [
					{ head, rows: segments.map((segment, index) => [String(index + 1), ...cells(segment)]) }
				],
				fields: [
					{
						id: 'udp',
						label: 'Sockets if it is UDP',
						german: 'Verbindungsloses Demultiplexing',
						format: wholeNumber,
						answer: String(udp)
					},
					{
						id: 'tcp',
						label: 'Sockets if these are open TCP connections',
						german: 'Verbindungsorientiertes Demultiplexing',
						format: wholeNumber,
						answer: String(tcp),
						diagnose: (wrong) =>
							wrong === String(segments.length)
								? 'Segments with the same four values belong to the same connection.'
								: undefined
					}
				],
				explanation: [
					`UDP only looks at the destination IP and port. There ${udp === 1 ? 'is only 1 combination' : `are ${udp} different combinations`}.`,
					`TCP looks at all four values. Rows that are completely equal belong to the same connection, which leaves ${tcp}.`
				]
			};
		},

		...quizGenerators<'ideas'>({
			ideas: {
				easy: [
					{
						text: 'What does a port number identify?',
						answer: 'A socket on a host',
						wrong: ['A host in a network', 'A cable on a switch', 'A user on a host'],
						why: 'The IP address leads to the host, and the port from there to the socket of the right process.'
					},
					{
						text: 'What is demultiplexing?',
						answer: 'Delivering received segments to the right sockets',
						wrong: [
							'Splitting large segments into smaller ones',
							'Sending one segment to several hosts',
							'Combining several lines into a faster one'
						],
						why: 'Multiplexing is the opposite direction: the sender collects the data of all sockets and adds the port numbers.'
					},
					{
						text: 'Which of these values are used together to identify a TCP connection?',
						correct: [
							'The source IP address',
							'The source port',
							'The destination IP address',
							'The destination port'
						],
						wrong: ['The sequence number', 'The size of the window'],
						why: 'If only one of the four is different, it is another connection with another socket. The other two change all the time.'
					}
				],
				medium: [
					{
						text: 'Two UDP clients send to the same port of a server. Which sockets receive the datagrams?',
						answer: 'The same one for both clients',
						wrong: [
							'One of its own for each client',
							'One of its own for each datagram',
							'A random one that is free'
						],
						why: 'UDP is connectionless (verbindungslos) and only looks at the destination. The program finds out who sent a datagram from its source address.'
					},
					{
						text: 'Which of these pairs of segments belong to two different TCP connections of the same server?',
						correct: [
							'Same source port, different source IP addresses',
							'Same source IP address, different source ports',
							'Same source, different destination ports'
						],
						wrong: [
							'Same addresses and ports, different sequence numbers',
							'Same addresses and ports, different payloads'
						],
						why: 'A connection is identified by both addresses and both ports (Vierertupel). One different value is enough, but nothing else counts.'
					},
					{
						text: 'A web server has 50 open TCP connections. Which port do its replies come from?',
						answer: 'All from the same port',
						wrong: [
							'Each from a port of its own',
							'Each from the port of its client',
							'From the next free port each'
						],
						why: 'Every connection has its own socket, but they all share the port of the server.'
					}
				],
				hard: [
					{
						text: 'A browser opens two connections to the same web server at once. What has to be different?',
						answer: 'The source port',
						wrong: ['The destination port', 'The source IP address', 'The destination IP address'],
						why: 'The other three values are the same for both, so only the source port can tell the connections apart.'
					},
					{
						text: 'Which statements about UDP demultiplexing are true?',
						correct: [
							'The destination address and port decide on the socket',
							'Datagrams of several clients can end up in the same socket',
							'The source port is useful for replies'
						],
						wrong: [
							'Each client gets its own socket on the server',
							'A datagram from an unknown client is discarded'
						],
						why: 'UDP is connectionless (verbindungslos), so it doesn’t keep track of clients. Separate sockets per client exist in TCP.'
					},
					{
						text: 'What is the minimum number of sockets of a TCP server that is talking to 8 clients and waiting for more?',
						answer: '9',
						wrong: ['8', '1', '16'],
						why: 'One socket per connection, plus the one that waits for new connections.'
					}
				]
			}
		})
	}
};
