import { int, pick, shuffle, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { number, wholeNumber, yesNo } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { bottleneck, delayTypes, endToEnd } from './delays';

/** Kilometers per millisecond. */
const media = {
	fiber: { name: 'optical fiber', speed: 200 },
	radio: { name: 'a radio link', speed: 300 }
} as const;

/** Bytes on the line and the time they take, for a file that is split into segments. */
export function transfer(size: number, mss: number, header: number, mbitPerSecond: number) {
	const segments = Math.ceil(size / mss);
	const total = size + segments * header;
	return { segments, total, ms: Math.round((total * 8) / (mbitPerSecond * 1000)) };
}

/** Round trip times along a path with one long cable between two hops. */
function randomTrace(rng: Rng, hops: number, spike: boolean) {
	const jumpAt = int(rng, 3, hops - 2);
	const ocean = int(rng, 75, 260);
	let time = int(rng, 1, 4);
	const times = Array.from({ length: hops }, (_, index) => {
		time += index === jumpAt ? ocean : int(rng, 0, 6);
		return [0, 1, 2].map(() => time + int(rng, 0, 4));
	});
	const spikeAt = spike ? pick(rng, [jumpAt - 2, jumpAt + 1]) : -1;
	if (spike) times[spikeAt] = times[spikeAt].map((value) => value + int(rng, 280, 400));
	return { times, jumpHop: jumpAt + 1, spikeHop: spikeAt + 1 };
}

const cities = ['ber', 'ham', 'cgn', 'par', 'mad', 'rom', 'osl', 'waw'];

type Kind =
	| 'min-rtt'
	| 'max-distance'
	| 'traceroute'
	| 'transfer'
	| 'tools'
	| 'end-to-end'
	| 'throughput'
	| 'delay-types';

export const latencyTrainer: TrainerDefinition<Kind, never> = {
	slug: 'latency-trainer',
	kinds: {
		'min-rtt': 'Shortest possible RTT',
		'max-distance': 'How far can the server be?',
		traceroute: 'Read a traceroute',
		transfer: 'Transfer time with headers',
		tools: 'Ping and traceroute',
		'end-to-end': 'End-to-end delay',
		throughput: 'Throughput and bottlenecks',
		'delay-types': 'Kinds of delay'
	},
	difficulties: {
		easy: 'Round numbers',
		medium: 'Arbitrary numbers',
		hard: 'Other media, outliers and large files'
	},
	targetSeconds: {
		'min-rtt': 25,
		'max-distance': 35,
		traceroute: 25,
		transfer: 80,
		tools: 25,
		'end-to-end': 60,
		throughput: 35,
		'delay-types': 20
	},
	generators: {
		'min-rtt'(rng, difficulty) {
			const { name, speed } = difficulty === 'hard' ? pick(rng, Object.values(media)) : media.fiber;
			const distance =
				difficulty === 'easy' ? int(rng, 1, 9) * 1000 : (int(rng, 5, 70) * speed) / 2;
			const rtt = (2 * distance) / speed;
			return {
				question: `A server is ${distance} km away, connected by ${name}, in which signals travel at ${speed},000 km/s. Which round trip time is physically possible at best?`,
				fields: [
					{
						id: 'rtt',
						label: 'Shortest RTT in milliseconds',
						german: 'Umlaufzeit',
						format: number,
						answer: String(rtt),
						diagnose: (wrong) =>
							wrong === String(rtt / 2)
								? 'That is one way. The reply has to come back as well.'
								: undefined
					}
				],
				explanation: [
					`There and back, the signal travels 2 · ${distance} km = ${2 * distance} km.`,
					`${speed},000 km/s are ${speed} km per millisecond: ${2 * distance} / ${speed} = ${rtt} ms.`,
					'Real values are higher: cables don’t run straight, and every router takes some time.'
				]
			};
		},

		'max-distance'(rng, difficulty) {
			const { name, speed } = difficulty === 'hard' ? pick(rng, Object.values(media)) : media.fiber;
			const rtt = difficulty === 'easy' ? int(rng, 1, 9) * 10 : int(rng, 3, 60) * 2;
			const limit = (rtt * speed) / 2;
			const possible = rng() < 0.5;
			// Clearly on one side of the limit.
			const claimed = Math.round((limit * (possible ? 0.6 : int(rng, 14, 30) / 10)) / 50) * 50;
			return {
				question: `A ping to a server takes ${rtt} ms. Signals travel through ${name} at ${speed},000 km/s. How far away can the server be, and can it be in a city ${claimed} km away?`,
				fields: [
					{
						id: 'distance',
						label: 'Largest possible distance in km',
						german: 'Größtmögliche Entfernung',
						format: number,
						answer: String(limit),
						diagnose: (wrong) =>
							wrong === String(limit * 2)
								? 'The signal has to cover the distance twice in this time.'
								: undefined
					},
					{
						id: 'possible',
						label: `Can it be ${claimed} km away?`,
						format: yesNo,
						answer: claimed <= limit ? 'yes' : 'no'
					}
				],
				explanation: [
					`In ${rtt} ms, the signal travels ${rtt} · ${speed} km = ${rtt * speed} km, there and back.`,
					`So the server is at most ${rtt * speed} / 2 = ${limit} km away.`,
					claimed <= limit
						? `${claimed} km are within reach. The rest of the time is spent on detours and in routers.`
						: `${claimed} km would take longer. Something closer must have answered, such as a server of a content delivery network (CDN).`
				]
			};
		},

		traceroute(rng, difficulty) {
			const hops = { easy: 6, medium: 8, hard: 10 }[difficulty];
			const { times, jumpHop, spikeHop } = randomTrace(rng, hops, difficulty === 'hard');
			const names = shuffle(rng, cities);
			return {
				question:
					'A traceroute shows these routers with three round trip times each. Which hop is the first one on the other side of an ocean?',
				givenTables: [
					{
						head: ['Hop', 'Router', 'RTT 1', 'RTT 2', 'RTT 3'],
						rows: times.map((values, index) => [
							String(index + 1),
							// The names must not give away the answer.
							`r${index + 1}${difficulty === 'easy' ? '' : `-${names[index % names.length].slice(0, 1)}${int(rng, 10, 99)}`}.example.net`,
							...values.map((value) => `${value} ms`)
						])
					}
				],
				fields: [
					{
						id: 'hop',
						label: 'Number of the hop',
						format: wholeNumber,
						answer: String(jumpHop),
						diagnose: (wrong) =>
							wrong === String(spikeHop)
								? 'The hops after it are fast again, so this router was only slow to answer.'
								: undefined
					}
				],
				explanation: [
					`From hop ${jumpHop} on, all times are much higher. A long cable adds its travel time to every router behind it.`,
					...(spikeHop
						? [
								`Hop ${spikeHop} is an outlier: later hops answer faster. Routers forward packets first and answer such requests when they have time.`
							]
						: [])
				]
			};
		},

		transfer(rng, difficulty) {
			const mss = difficulty === 'easy' ? 1000 : pick(rng, [1200, 1380, 1440, 1460]);
			const header = difficulty === 'easy' ? 50 : pick(rng, [54, 58, 70, 78]);
			const size = { easy: int(rng, 1, 9), medium: int(rng, 10, 80), hard: int(rng, 200, 900) }[
				difficulty
			];
			const rate = pick(
				rng,
				{ easy: [10], medium: [10, 20, 50], hard: [40, 200, 250] }[difficulty]
			);
			const { segments, total, ms } = transfer(size * 1000000, mss, header, rate);
			return {
				question: `A file of ${size} MB (1 MB = 1,000,000 bytes) is sent in segments with up to ${mss} bytes of data. The headers of all layers add ${header} bytes per segment. The line carries ${rate} Mbit/s, and there are no pauses.`,
				fields: [
					{
						id: 'segments',
						label: 'Number of segments',
						german: 'Anzahl der Segmente',
						format: number,
						answer: String(segments)
					},
					{
						id: 'total',
						label: 'Bytes on the line, including headers',
						german: 'Übertragene Bytes insgesamt',
						format: number,
						answer: String(total)
					},
					{
						id: 'time',
						label: 'Transfer time in whole milliseconds',
						german: 'Übertragungsdauer',
						format: number,
						answer: String(ms),
						diagnose: (wrong) =>
							wrong === String(Math.round(total / (rate * 1000)))
								? 'The rate is given in bits, so multiply the bytes by 8.'
								: undefined
					}
				],
				explanation: [
					`${size * 1000000} / ${mss}, rounded up, gives ${segments} segments.`,
					`Headers: ${segments} · ${header} = ${segments * header} bytes. In total: ${total} bytes.`,
					`${total} · 8 bits / ${rate * 1000000} bits per second ≈ ${ms} ms.`
				]
			};
		},

		'end-to-end': endToEnd,
		throughput: bottleneck,

		...quizGenerators<'tools' | 'delay-types'>({
			'delay-types': delayTypes,
			tools: {
				easy: [
					{
						text: 'What does `ping` measure?',
						answer: 'The time until a reply comes back',
						wrong: [
							'The time of the way there only',
							'The bandwidth of the slowest line on the way',
							'The number of routers on the way'
						],
						why: 'This is the round trip time (RTT, Umlaufzeit). The way back may even take a different route.'
					},
					{
						text: 'What does `traceroute` show?',
						correct: [
							'The routers on the way to the destination',
							'The round-trip time to each of these routers'
						],
						wrong: [
							'The bandwidth of every link on the way',
							'The open ports of the destination',
							'The packets of other users'
						],
						why: 'It sends several packets to each hop and measures how long the replies take. It can’t see anything else of the routers.'
					},
					{
						text: 'Why does a ping to your own computer take far less than a millisecond?',
						answer: 'The packet never leaves the computer',
						wrong: [
							'The nearest router answers it right away',
							'The reply comes from a cache',
							'Short packets are sent first'
						],
						why: 'Addresses from 127.0.0.0/8 belong to the loopback interface, which hands packets straight back.'
					}
				],
				medium: [
					{
						text: 'What can make the route to the same host differ between two runs of `traceroute`?',
						correct: [
							'A router on the way failed',
							'Traffic is balanced over several links',
							'A network operator changed its routing'
						],
						wrong: [
							'The packets contain different data',
							'The destination has more open connections'
						],
						why: 'Packets are forwarded independently of each other, and routing tables can change at any time. Routers don’t care about the content.'
					},
					{
						text: 'A website from Japan answers a ping from Germany within 12 ms. What is the best explanation?',
						answer: 'A server nearby delivers the website',
						wrong: [
							'The line to Japan is hardly used',
							'The website uses a faster protocol',
							'The ping was only sent one way'
						],
						why: 'Light in fiber covers about 1200 km there and back in this time. Content delivery networks keep copies close to the users.'
					},
					{
						text: 'One router in the middle of a traceroute shows only `*`. All later hops answer normally. What does this mean?',
						answer: 'The router forwards packets but does not answer',
						wrong: [
							'The connection is interrupted there',
							'The destination cannot be reached from your network',
							'The router is the destination'
						],
						why: 'Many routers ignore such requests or limit how many they answer. If it were down, nothing behind it would answer.'
					}
				],
				hard: [
					{
						text: 'How does `traceroute` make each router on the way reveal itself?',
						answer: 'It sends packets that expire after 1, 2, 3, … hops',
						wrong: [
							'It asks the DNS server for a list of routers',
							'It sends a ping to every address that could be on the way',
							'It asks each router for its neighbors'
						],
						why: 'Every router lowers the time to live (TTL). Whoever reaches 0 drops the packet and reports this with an ICMP message.'
					},
					{
						text: 'A line is replaced by one of the same length and medium, but with ten times the bandwidth. What gets shorter?',
						correct: ['The time to put a packet on the line', 'The transfer time of a large file'],
						wrong: [
							'The time that a signal needs from end to end',
							'The physical lower limit of the RTT'
						],
						why: 'The propagation delay (Ausbreitungsverzögerung) depends on length and medium only. Bandwidth shortens the transmission delay (Übertragungsverzögerung).'
					},
					{
						text: 'Which delay varies the most between two pings to the same host?',
						answer: 'The waiting time in router queues',
						wrong: [
							'The travel time in a long undersea cable',
							'The time to send the bits',
							'The time to look up the name'
						],
						why: 'Queueing delay (Wartezeit) depends on the other traffic at that moment. The others are nearly constant, and names are looked up only once.'
					}
				]
			}
		})
	}
};
