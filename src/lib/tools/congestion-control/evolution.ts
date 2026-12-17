import { int, pick, type Difficulty, type Field, type Generator } from '#lib/trainer/exercise.js';
import { wholeNumber } from '#lib/trainer/formats.js';
import { classify, type QuestionSource } from '#lib/trainer/quiz.js';

/** Connections that share a bottleneck equally. */
export const fairShare: Generator<'fairness', never> = (rng, difficulty) => {
	const hard = difficulty === 'hard';
	// Other connections, and those of one additional application.
	const others = pick(
		rng,
		{ easy: [3, 4, 5, 7], medium: [6, 7, 8, 10, 11], hard: [8, 10, 12, 14] }[difficulty]
	);
	const own = difficulty === 'easy' ? 1 : int(rng, 2, 8);
	const share = int(rng, 2, 15);
	const udp = hard ? int(rng, 2, 12) * 5 : 0;
	const all = others + own;
	const capacity = all * share + udp;
	const fields: Field[] = [
		{
			id: 'share',
			label: 'Mbit/s for each TCP connection',
			format: wholeNumber,
			answer: String(share),
			diagnose: (wrong) =>
				wrong === String(capacity / others)
					? 'The new application takes part in sharing as well.'
					: undefined
		}
	];
	if (own > 1)
		fields.push({
			id: 'own',
			label: 'Mbit/s for the new application in total',
			format: wholeNumber,
			answer: String(own * share)
		});
	return {
		question: `${others} TCP connections of other users share a line with ${capacity} Mbit/s, which is their bottleneck.${
			udp ? ` A UDP application sends ${udp} Mbit/s over the same line, whatever happens.` : ''
		} Now a new application opens ${own === 1 ? 'one more connection' : `${own} more connections at once`}. How much does everyone get if TCP is perfectly fair and nothing is wasted?`,
		fields,
		explanation: [
			...(udp
				? [
						`UDP has no congestion control, so it keeps its ${udp} Mbit/s. This leaves ${capacity} − ${udp} = ${capacity - udp} Mbit/s for TCP.`
					]
				: []),
			`${others} + ${own} = ${all} connections share ${capacity - udp} Mbit/s: ${capacity - udp} / ${all} = ${share} Mbit/s each.`,
			...(own > 1
				? [
						`The new application gets ${own} · ${share} = ${own * share} Mbit/s. TCP is fair per connection, not per user, which is why browsers like to open several.`
					]
				: [])
		]
	};
};

const controls = [
	'Flow control (Flusskontrolle)',
	'Congestion control (Überlastkontrolle)'
] as const;
const [flow, congestion] = controls;

/** Causes of congestion, fairness, newer variants and QUIC. */
export const evolution: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		...classify('Flow control or congestion control?', controls, [
			{
				text: 'It protects the receiver from too much data.',
				answer: flow,
				why: 'The receiver reports how much space is left in its buffer (rwnd).'
			},
			{
				text: 'It protects the routers on the way from too much data.',
				answer: congestion,
				why: 'The sender has to estimate the state of the network itself (cwnd).'
			}
		]),
		{
			text: 'What happens if everyone sends more than the network can transport?',
			correct: [
				'Queues in routers get longer',
				'Packets get lost and are repeated',
				'Less useful data arrives in the end'
			],
			wrong: ['Routers raise the data rate of their lines'],
			why: 'Repeated packets add to the load. Without congestion control, the throughput even falls as the load rises.'
		},
		{
			text: 'What is QUIC?',
			answer: 'A protocol on top of UDP that HTTP/3 uses',
			wrong: [
				'A faster kind of cable for data centers',
				'A version of TCP without acknowledgments',
				'A routing protocol between providers'
			],
			why: 'It is implemented in applications, not in the operating system, so it can be developed further quickly.'
		}
	],
	medium: [
		{
			text: 'What does QUIC provide?',
			correct: ['Reliable delivery', 'Encryption', 'Congestion control'],
			wrong: ['A guaranteed bandwidth', 'New routes through the Internet'],
			why: 'UDP offers nothing of this. The algorithms are similar to those of TCP.'
		},
		{
			text: 'What is the goal of fairness in TCP?',
			answer: 'Connections share a bottleneck equally',
			wrong: [
				'Every user gets the same rate, whatever they do',
				'Connections that began first get the highest rate',
				'Large files are sent before small ones'
			],
			why: 'With additive increase and multiplicative decrease, the windows approach each other after every loss.'
		},
		{
			text: 'How does ECN (Explicit Congestion Notification) work?',
			answer: 'Routers mark packets before they have to drop them',
			wrong: [
				'Senders ask every router for its load in advance',
				'Receivers drop every second packet on purpose',
				'Routers send a list of their queues to all hosts'
			],
			why: 'The receiver passes the mark on to the sender, which slows down. This is congestion control with support by the network.'
		},
		{
			text: 'In some networks, switches write into special control cells how busy they are. What can a sender do with them?',
			correct: [
				'Raise its rate as long as there is free capacity',
				'Slow down before packets get lost'
			],
			wrong: ['Find out the size of the receive buffer', 'Choose the route of its packets'],
			why: 'ATM did this for its service ABR (Available Bit Rate). The network supports the sender, while classic TCP has to draw conclusions from losses.'
		}
	],
	hard: [
		(rng) => {
			const window = int(rng, 3, 12) * 8;
			const rtt = pick(rng, [20, 40, 50]);
			const rate = (window * 8 * 3) / 4 / rtt;
			const format = (value: number) => `${Math.round(value * 1000) / 1000} Mbit/s`;
			return {
				text: `The window of a TCP connection moves between ${window / 2} and ${window} kB in a sawtooth pattern (Sägezahn), at an RTT of ${rtt} ms. Which throughput does it reach on average? (1 kB = 1000 bytes)`,
				answer: format(rate),
				wrong: [format((rate * 4) / 3), format((rate * 2) / 3), format(rate / 8)],
				why: `On average, the window is ¾ of its maximum: ${(window * 3) / 4} kB per round trip. ${(window * 3) / 4} · 8 kbit / ${rtt} ms = ${format(rate)}.`
			};
		},
		{
			text: 'Which problem of HTTP/2 does QUIC solve with its streams?',
			answer: 'A lost packet no longer holds up all other files',
			wrong: [
				'Files no longer have to be requested one by one',
				'Files can be sent without any encryption',
				'Files can now be sent in both directions'
			],
			why: 'With TCP, everything behind a gap has to wait, as it only knows a single stream of bytes. QUIC delivers each stream reliably on its own.'
		},
		{
			text: 'What distinguishes TCP CUBIC from TCP Reno?',
			answer: 'It grows quickly, but slowly near the last loss',
			wrong: [
				'It always sends with the window of the first loss',
				'It triples its window after every acknowledged segment',
				'It no longer reacts to losses, only to timeouts'
			],
			why: 'The bottleneck often stays the same. The window follows a cubic function with its turning point at the last loss. It is the default in common operating systems.'
		},
		{
			text: 'In which situations does classic TCP perform poorly?',
			correct: [
				'On lines with a very high rate and a long RTT',
				'On radio links that lose packets without congestion'
			],
			wrong: ['On short lines without any losses', 'When the receiver has a large buffer'],
			why: 'It takes every loss for congestion and halves its window. With a long RTT, it takes many rounds to grow again.'
		},
		{
			text: 'Why is UDP considered unfair towards TCP?',
			answer: 'It keeps its rate while TCP slows down',
			wrong: [
				'Routers always forward UDP packets first',
				'It uses the same ports as TCP connections',
				'It opens several connections at the same time'
			],
			why: 'Without congestion control, UDP pushes TCP aside. Applications that use it should limit themselves.'
		}
	]
};
