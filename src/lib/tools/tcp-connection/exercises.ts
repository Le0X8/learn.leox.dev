import { int, pick, type Field, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { wholeNumber } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

interface Segment {
	from: 'Client' | 'Server';
	flags: string;
	bytes: number;
	seq: number;
	/** Missing in the very first segment. */
	ack?: number;
}

/** The client connects, sends data and closes its direction. SYN and FIN count like one byte. */
export function connection(client: number, server: number, bytes: number): Segment[] {
	const next = { Client: client, Server: server };
	const send = (from: Segment['from'], flags: string, size: number, length = size): Segment => {
		const other = from === 'Client' ? 'Server' : 'Client';
		const segment: Segment = { from, flags, bytes: size, seq: next[from] };
		if (flags.includes('ACK')) segment.ack = next[other];
		next[from] += length;
		return segment;
	};
	return [
		send('Client', 'SYN', 0, 1),
		send('Server', 'SYN, ACK', 0, 1),
		send('Client', 'ACK', 0),
		send('Client', 'ACK', bytes),
		send('Server', 'ACK', 0),
		send('Client', 'FIN, ACK', 0, 1),
		send('Server', 'ACK', 0)
	];
}

/** Weight of 1/8 for the new sample. */
export const estimate = (old: number, sample: number) => old + (sample - old) / 8;

/** Samples that lead to whole numbers. */
function randomSamples(rng: Rng, start: number, count: number) {
	const samples: { sample: number; after: number }[] = [];
	let current = start;
	for (let index = 0; index < count; index++) {
		const step = pick(rng, [-4, -3, -2, 2, 3, 4, 5, 6]);
		samples.push({ sample: current + 8 * step, after: current + step });
		current += step;
	}
	return samples;
}

type Kind = 'handshake' | 'states' | 'timeout' | 'flow-control' | 'header';

export const tcpConnectionTrainer: TrainerDefinition<Kind, never> = {
	slug: 'tcp-connection',
	kinds: {
		handshake: 'Handshake and closing',
		states: 'States of a connection',
		timeout: 'Estimate the RTT',
		'flow-control': 'Receive window',
		header: 'Header fields and flags'
	},
	difficulties: {
		easy: 'One step, basic terms',
		medium: 'Several steps',
		hard: 'Closing, special cases and pitfalls'
	},
	targetSeconds: { handshake: 45, states: 25, timeout: 45, 'flow-control': 40, header: 20 },
	generators: {
		handshake(rng, difficulty) {
			const client = int(rng, 100, 4000);
			const server = int(rng, 5000, 9000);
			const bytes = int(rng, 12, 600);
			const count = { easy: 3, medium: 5, hard: 7 }[difficulty];
			const segments = connection(client, server, bytes).slice(0, count);
			return {
				question: `A client opens a TCP connection${difficulty === 'easy' ? '' : difficulty === 'medium' ? ` and sends ${bytes} bytes` : `, sends ${bytes} bytes and closes its direction`}. It chooses ${client} as its initial sequence number (ISN), the server chooses ${server}. Which numbers do the segments carry?`,
				tables: [
					{
						head: ['#', 'From', 'Flags', 'Payload', 'SEQ', 'ACK'],
						rows: segments.map(({ from, flags, bytes: size, seq, ack }, index) => {
							const field = (name: string, value: number): Field => ({
								id: `${name}-${index + 1}`,
								label: `${name.toUpperCase()} of segment ${index + 1}`,
								format: wholeNumber,
								answer: String(value)
							});
							return [
								String(index + 1),
								from,
								flags,
								String(size),
								field('seq', seq),
								ack === undefined ? '–' : field('ack', ack)
							];
						})
					}
				],
				explanation: [
					'SYN and FIN use up one sequence number each, although they carry no data. A pure ACK uses up none.',
					`The server confirms the SYN with ${client} + 1 = ${client + 1}, the client confirms the SYN of the server with ${server} + 1 = ${server + 1}.`,
					...(count > 3
						? [
								`The data starts at ${client + 1}, so the server expects ${client + 1} + ${bytes} = ${client + 1 + bytes} next.`
							]
						: []),
					...(count > 5
						? [
								`The FIN has this number, so it is confirmed with ${client + 2 + bytes}. The server could still send data in its direction.`
							]
						: [])
				]
			};
		},

		timeout(rng, difficulty) {
			const start = int(rng, 50, 200);
			const factor = pick(rng, [2, 3, 4]);
			const samples = randomSamples(rng, start, { easy: 1, medium: 2, hard: 2 }[difficulty]);
			const final = samples.at(-1)!.after;
			// This segment was sent twice, so nobody knows which copy the ACK belongs to.
			const ignored = difficulty === 'hard' ? int(rng, 250, 900) : undefined;
			const rows = samples.map(({ sample }) => [`${sample} ms`, 'no']);
			if (ignored) rows.splice(int(rng, 0, rows.length), 0, [`${ignored} ms`, 'yes']);
			return {
				question: `TCP has estimated an RTT of ${start} ms (EstimatedRTT). Then it measures ${rows.length === 1 ? 'this value' : 'these values'}. The weight α of a new value is 1/8, and the timeout is ${factor} times the estimate.`,
				givenTables: [
					{
						head: ['#', 'Time until the ACK', 'Segment was repeated'],
						rows: rows.map((row, index) => [String(index + 1), ...row])
					}
				],
				fields: [
					{
						id: 'estimate',
						label: 'New estimate in ms',
						german: 'Geschätzte RTT',
						format: wholeNumber,
						answer: String(final),
						diagnose: (wrong) =>
							wrong === String(samples.at(-1)!.sample)
								? 'The old values still count, with a weight of 7/8.'
								: undefined
					},
					{
						id: 'timeout',
						label: 'Timeout in ms',
						format: wholeNumber,
						answer: String(final * factor)
					}
				],
				explanation: [
					'EstimatedRTT = (1 − α) · EstimatedRTT + α · SampleRTT. In other words, it moves towards the new value by 1/8 of the difference.',
					...(ignored
						? [
								`The ${ignored} ms don’t count: the segment was sent twice, and the ACK could belong to either copy.`
							]
						: []),
					...samples.map(({ sample, after }, index) => {
						const before = index ? samples[index - 1].after : start;
						return `Sample ${sample}: 7/8 · ${before} + 1/8 · ${sample} = ${after} ms.`;
					}),
					`Timeout: ${factor} · ${final} = ${factor * final} ms.`
				]
			};
		},

		'flow-control'(rng, difficulty) {
			const buffer = int(rng, 8, 40) * 500;
			const unread = int(rng, 2, Math.floor(buffer / 500) - 5) * 500;
			const window = buffer - unread;
			const congestion = difficulty === 'hard' ? int(rng, 3, 45) * 500 : Infinity;
			const limit = Math.min(window, congestion);
			const onTheWay = int(rng, 1, Math.floor(limit / 100) - 1) * 100;
			const read = int(rng, 20, 90) * 100;
			// Everything that has arrived is already confirmed.
			const acked = read + unread;
			const easy = difficulty === 'easy';
			return {
				question: easy
					? `The receive buffer (Empfangspuffer) of a host has room for ${buffer} bytes. The application hasn’t read ${unread} of them yet. ${onTheWay} more bytes are on the way to it and not confirmed yet.`
					: `The receive buffer (Empfangspuffer) of a host has room for ${buffer} bytes. The last byte that has arrived is ${read + unread}, the last one read by the application is ${read}. For the sender, the last byte sent is ${acked + onTheWay}, and the last one confirmed is ${acked}.${difficulty === 'hard' ? ` Its congestion window (cwnd) is ${congestion} bytes.` : ''}`,
				fields: [
					{
						id: 'window',
						label: 'Receive window in bytes (rwnd)',
						german: 'Empfangsfenster',
						format: wholeNumber,
						answer: String(window),
						diagnose: (wrong) =>
							wrong === String(unread) ? 'That part of the buffer is occupied.' : undefined
					},
					{
						id: 'more',
						label: 'Bytes the sender may still send right now',
						german: 'Verbleibender Sendekredit',
						format: wholeNumber,
						answer: String(limit - onTheWay),
						diagnose: (wrong) =>
							wrong === String(limit)
								? 'The bytes on the way need room in the buffer as well.'
								: undefined
					}
				],
				explanation: [
					...(easy
						? []
						: [`${read + unread} − ${read} = ${unread} bytes are still waiting in the buffer.`]),
					`Free space: ${buffer} − ${unread} = ${window} bytes. The receiver reports this in every segment.`,
					...(easy ? [] : [`On the way: ${acked + onTheWay} − ${acked} = ${onTheWay} bytes.`]),
					...(difficulty === 'hard'
						? [`The smaller one of both windows counts: min(${window}, ${congestion}) = ${limit}.`]
						: []),
					`So ${limit} − ${onTheWay} = ${limit - onTheWay} more bytes may be sent.`
				]
			};
		},

		...quizGenerators<'states' | 'header'>({
			states: {
				easy: [
					{
						text: 'Which segments form the three-way handshake (Drei-Wege-Handshake)?',
						answer: 'SYN, SYN+ACK, ACK',
						wrong: ['SYN, ACK, FIN', 'SYN, SYN, ACK+ACK', 'ACK, SYN+ACK, SYN'],
						why: 'Both sides announce their first sequence number with SYN and confirm the one of the other side.'
					},
					{
						text: 'A server program is waiting for its first client. In which state is its socket?',
						answer: 'LISTEN',
						wrong: ['ESTABLISHED', 'SYN_SENT', 'CLOSE_WAIT'],
						why: 'It stays in this state until a SYN arrives.'
					},
					{
						text: 'What is agreed on during the handshake?',
						correct: [
							'The first sequence number of the client',
							'The first sequence number of the server'
						],
						wrong: [
							'The route of the segments through the network',
							'The total amount of data',
							'The time at which the connection ends'
						],
						why: 'Both sides also create buffers and tell each other their receive windows. Routers know nothing about the connection.'
					}
				],
				medium: [
					{
						text: 'A client has sent a SYN, but nothing has come back yet. In which state is it?',
						answer: 'SYN_SENT',
						wrong: ['SYN_RCVD', 'LISTEN', 'ESTABLISHED'],
						why: 'SYN_RCVD is the state of the server after it has answered with SYN and ACK.'
					},
					{
						text: 'When does the server consider the connection established?',
						answer: 'When the ACK for its own SYN arrives',
						wrong: [
							'When the SYN of the client arrives',
							'When it sends its SYN and ACK',
							'When the first byte of data arrives'
						],
						why: 'Only then does it know that the client can hear it. The client gets there half a round trip earlier.'
					},
					{
						text: 'Why does closing a connection usually need a FIN from both sides?',
						answer: 'Each direction is closed separately',
						wrong: [
							'The first FIN is often lost on the way',
							'A FIN can’t be confirmed with an ACK',
							'The second FIN deletes the sequence numbers'
						],
						why: 'After the first FIN, the other side may still send data. It sends its own FIN when it is done.'
					},
					{
						text: 'Which of these states belong to the side that closes the connection first?',
						correct: ['FIN_WAIT_1', 'FIN_WAIT_2', 'TIME_WAIT'],
						wrong: ['CLOSE_WAIT', 'LAST_ACK'],
						why: 'The other side is in CLOSE_WAIT after the first FIN, and in LAST_ACK after it has sent its own.'
					}
				],
				hard: [
					{
						text: 'Why does the side that closes first stay in TIME_WAIT for a while?',
						answer: 'Its last ACK might have to be repeated',
						wrong: [
							'The application might still want to send data',
							'The server has to find a new client first',
							'The port number has to be confirmed by the router'
						],
						why: 'The other side would repeat its FIN. Besides, old segments disappear from the network in the meantime.'
					},
					{
						text: 'Why are two messages (SYN and ACK) not enough to open a connection reliably?',
						answer: 'The server wouldn’t know if its number has arrived',
						wrong: [
							'The client couldn’t find out the port of the server',
							'The server couldn’t check the checksum of the SYN',
							'The client wouldn’t know the address of the server'
						],
						why: 'An old, delayed SYN could also open a connection that nobody wants anymore.'
					},
					{
						text: 'Why is the initial sequence number chosen randomly?',
						correct: [
							'Old segments are unlikely to fit into the new connection',
							'Attackers can hardly guess it to insert segments'
						],
						wrong: [
							'It encrypts the data of the connection',
							'It prevents segments from getting lost',
							'It makes every segment a different length'
						],
						why: 'With a fixed start, the numbers of an earlier connection between the same ports could match.'
					},
					{
						text: 'A server is in CLOSE_WAIT. What has happened, and what is missing?',
						answer: 'The client is done, the server still has to call `close`',
						wrong: [
							'The server is done, the client still has to call `close`',
							'Both are done, only the last ACK is still missing',
							'The handshake isn’t complete, the last ACK is missing'
						],
						why: 'It has confirmed the FIN of the client. Many sockets in this state often mean that a program forgets to close them.'
					}
				]
			},
			header: {
				easy: [
					{
						text: 'What does the sequence number in a TCP segment count?',
						answer: 'Bytes',
						wrong: ['Segments', 'Connections', 'Milliseconds'],
						why: 'It is the number of the first byte in this segment, as TCP transports a stream of bytes (Bytestrom).'
					},
					{
						text: 'Which flag says that a host wants to open a connection?',
						answer: 'SYN',
						wrong: ['FIN', 'RST', 'PSH'],
						why: 'It stands for synchronize: the sequence numbers are synchronized.'
					},
					{
						text: 'Which fields do the headers of UDP and TCP have in common?',
						correct: ['Source port', 'Destination port', 'Checksum'],
						wrong: ['Sequence number', 'Receive window', 'Flags'],
						why: 'UDP only adds the length. It knows no connection, no order and no flow control.'
					}
				],
				medium: [
					{
						text: 'What does the RST flag do?',
						answer: 'It ends the connection at once',
						wrong: [
							'It asks for the last segment again',
							'It sets the sequence number to 0',
							'It restarts the timer of the sender'
						],
						why: 'A host also sends it if a segment arrives for a port where nobody is listening.'
					},
					{
						text: 'When is the acknowledgment number of a segment valid?',
						answer: 'If the ACK flag is set',
						wrong: [
							'If the segment contains no data',
							'If the SYN flag isn’t set',
							'If it is higher than the sequence number'
						],
						why: 'That is the case for every segment except the very first one.'
					},
					{
						text: 'Why does a TCP header contain its own length?',
						answer: 'The options at its end vary in length',
						wrong: [
							'The port numbers vary in length',
							'The checksum can be left out',
							'The data may come before the header'
						],
						why: 'Without options, it has 20 bytes. The receiver has to know where the data begins.'
					},
					{
						text: 'Which statements about piggybacking (huckepack) are true?',
						correct: [
							'A data segment also carries an ACK for the other direction',
							'It saves segments that would contain nothing but an ACK'
						],
						wrong: [
							'Two connections share one segment',
							'Data is sent before the handshake is complete'
						],
						why: 'It works because TCP is full duplex (Vollduplex): both sides can send data.'
					}
				],
				hard: [
					(rng) => {
						const words = int(rng, 6, 15);
						return {
							text: `The header length field of a TCP segment contains ${words}. How many bytes of options are there?`,
							answer: String(words * 4 - 20),
							wrong: [String(words * 4), String(words), String(words * 4 - 8)],
							why: `The length is counted in words of 32 bits: ${words} · 4 = ${words * 4} bytes. The fixed part takes 20 of them.`
						};
					},
					{
						text: 'Three ACKs with the same number follow the first one. What does a sender with fast retransmit do?',
						answer: 'It repeats the missing segment at once',
						wrong: [
							'It repeats everything that isn’t confirmed yet',
							'It waits for the timer, then sends faster',
							'It opens a second connection for the missing data'
						],
						why: 'Timeouts are relatively long. Duplicate ACKs show early that a segment is missing while later ones arrive.'
					},
					{
						text: 'In which cases does a TCP receiver send an ACK at once, instead of waiting for a moment?',
						correct: [
							'A segment arrives behind a gap',
							'A segment fills the beginning of a gap',
							'The previous segment isn’t confirmed yet'
						],
						wrong: ['One expected segment arrives, everything before it is confirmed'],
						why: 'After a single expected segment, it waits up to 500 ms, as one ACK could confirm the next one, too (verzögertes ACK).'
					},
					{
						text: 'What happens if the timeout of TCP is too short or too long?',
						correct: [
							'Too short: segments are repeated needlessly',
							'Too long: the reaction to losses is slow'
						],
						wrong: [
							'Too short: the receiver gets wrong data',
							'Too long: the connection loses its order'
						],
						why: 'It should be a bit longer than the RTT. As the RTT keeps changing, TCP estimates it all the time.'
					}
				]
			}
		})
	}
};
