import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Difficulty,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { number, wholeNumber, yesNo } from '#lib/trainer/formats.js';

type Host = 'Laptop' | 'Server';

interface Send {
	from: Host;
	bytes: number;
}

interface Segment extends Send {
	seq: number;
	ack: number;
}

const other = (host: Host): Host => (host === 'Laptop' ? 'Server' : 'Laptop');

/** Every data segment, each directly followed by its pure ACK. `seq` is each host's next number. */
export function exchange(seq: Record<Host, number>, sends: readonly Send[]): Segment[] {
	const next = { ...seq };
	return sends.flatMap(({ from, bytes }) => {
		const to = other(from);
		const data = { from, bytes, seq: next[from], ack: next[to] };
		next[from] += bytes;
		return [data, { from: to, bytes: 0, seq: next[to], ack: next[from] }];
	});
}

/** ACK numbers of a receiver that buffers out-of-order segments, one per arriving segment. */
export function cumulativeAcks(start: number, bytes: number, arrivals: readonly number[]) {
	const received = new Set<number>();
	return arrivals.map((segment) => {
		received.add(segment);
		let next = 0;
		while (received.has(next)) next++;
		return start + next * bytes;
	});
}

function randomSends(rng: Rng, difficulty: Difficulty): Send[] {
	const count = { easy: 2, medium: 3, hard: 5 }[difficulty];
	let from = pick(rng, ['Laptop', 'Server'] as const);
	return Array.from({ length: count }, (_, index) => {
		// Hard mode also has the same host sending twice in a row.
		if (index > 0 && (difficulty !== 'hard' || rng() < 0.6)) from = other(from);
		return { from, bytes: difficulty === 'easy' ? int(rng, 1, 20) * 10 : int(rng, 20, 400) };
	});
}

const duplicateAckScenarios: { label: string; answer: 'yes' | 'no'; why: string }[] = [
	{
		label: 'A data segment is lost, but later ones arrive.',
		answer: 'yes',
		why: 'Segment loss: every later segment makes the receiver repeat the ACK for the gap.'
	},
	{
		label: 'Data segments overtake each other in the network.',
		answer: 'yes',
		why: 'Reordering: a segment that arrives too early makes the receiver repeat its last ACK.'
	},
	{
		label: 'The network delivers a data segment twice.',
		answer: 'yes',
		why: 'Duplicated segment: the receiver acknowledges the second copy with the same number.'
	},
	{
		label: 'The sender times out too early and retransmits a segment that did arrive.',
		answer: 'yes',
		why: 'Premature timeout: the receiver already has the data and repeats its ACK.'
	},
	{
		label: 'All data segments arrive exactly once and in order.',
		answer: 'no',
		why: 'Without gaps or copies, every new ACK number is higher than the last.'
	},
	{
		label: 'One ACK is lost, but the ACK for the next segment arrives in time.',
		answer: 'no',
		why: 'Lost ACK: the next cumulative ACK covers it, and the sender sees no number twice.'
	},
	{
		label: 'The very last data segment is lost, and nothing is sent after it.',
		answer: 'no',
		why: 'Lost last segment: nothing arrives that could trigger another ACK, so only a timeout helps.'
	},
	{
		label: 'The receiver waits briefly and acknowledges two new segments with one ACK.',
		answer: 'no',
		why: 'Delayed ACK: this gives fewer ACKs, not repeated ones.'
	}
];

/** Accepts the first letter as well. */
const sender: AnswerFormat = {
	control: 'text',
	help: 'Enter L for the laptop or S for the server, and whole numbers for the payload.',
	width: 6,
	normalize(input) {
		const text = input.trim().toLowerCase();
		if (text === 'l' || text === 'laptop') return 'Laptop';
		return text === 's' || text === 'server' ? 'Server' : null;
	}
};

/** Splits a file into segments of at most `mss` bytes. */
export function segmentation(size: number, mss: number, firstSeq: number) {
	const segments = Math.ceil(size / mss);
	return {
		segments,
		lastSize: size - (segments - 1) * mss,
		lastSeq: firstSeq + (segments - 1) * mss
	};
}

type Kind =
	'exchange' | 'trace' | 'segmentation' | 'sequence-space' | 'cumulative-acks' | 'duplicate-acks';

export const tcpTrainer: TrainerDefinition<Kind, never> = {
	slug: 'tcp-trainer',
	kinds: {
		exchange: 'SEQ and ACK numbers',
		trace: 'Read a recorded connection',
		segmentation: 'Split a file into segments',
		'sequence-space': 'Range of sequence numbers',
		'cumulative-acks': 'Cumulative ACKs with loss',
		'duplicate-acks': 'Causes of duplicate ACKs'
	},
	difficulties: {
		easy: 'Few messages with round numbers',
		medium: 'More messages, arbitrary numbers',
		hard: 'Long exchanges, several losses'
	},
	targetSeconds: {
		exchange: 75,
		trace: 60,
		segmentation: 60,
		'sequence-space': 25,
		'cumulative-acks': 45,
		'duplicate-acks': 40
	},
	generators: {
		exchange(rng, difficulty) {
			const start = { Laptop: int(rng, 10, 900), Server: int(rng, 10, 900) };
			const sends = randomSends(rng, difficulty);
			const segments = exchange(start, sends);
			return {
				question: `A laptop and a server exchange data over an open TCP connection. The laptop's next byte has sequence number ${start.Laptop}, the server's next byte ${start.Server}. They make these transmissions one after the other, each confirmed by a separate ACK. Which numbers do the segments carry?`,
				givenTables: [
					{
						head: ['#', 'Direction', 'Payload'],
						rows: sends.map(({ from, bytes }, index) => [
							String(index + 1),
							`${from} → ${other(from)}`,
							`${bytes} bytes`
						])
					}
				],
				tables: [
					{
						head: ['Message', 'Payload', 'SEQ', 'ACK'],
						rows: segments.map(({ from, bytes, seq, ack }, index) => {
							const message = `${from} → ${other(from)} ${index % 2 ? '(ACK)' : '(data)'}`;
							const field = (id: string, label: string, answer: number): Field => ({
								id: `${id}-${index}`,
								label: `${message}, message ${index + 1}: ${label}`,
								format: wholeNumber,
								answer: String(answer)
							});
							return [
								message,
								field('bytes', 'payload in bytes', bytes),
								field('seq', 'SEQ number', seq),
								field('ack', 'ACK number', ack)
							];
						})
					}
				],
				explanation: [
					'SEQ is the number of the first byte a host sends, ACK the number of the byte it expects next.',
					...sends.map(({ from, bytes }, index) => {
						const { seq, ack } = segments[2 * index];
						return `${from} sends ${bytes} bytes from ${seq}, so ${other(from)} answers with SEQ ${ack} and ACK ${seq} + ${bytes} = ${seq + bytes}.`;
					}),
					'A pure ACK has no payload, so it uses up no sequence numbers.'
				]
			};
		},

		trace(rng, difficulty) {
			const count = { easy: 4, medium: 5, hard: 6 }[difficulty];
			const next = { Laptop: int(rng, 1000, 4000), Server: int(rng, 6000, 9000) };
			let from = pick(rng, ['Laptop', 'Server'] as const);
			const messages = Array.from({ length: count }, () => {
				const bytes = difficulty === 'easy' ? int(rng, 1, 9) * 10 : int(rng, 11, 400);
				const message = { from, bytes, seq: next[from], ack: next[other(from)] };
				next[from] += bytes;
				from = other(from);
				return message;
			});
			const repeated = difficulty === 'easy' ? -1 : int(rng, 1, count - 2);
			if (repeated > 0) messages.splice(repeated, 0, messages[repeated]);
			const first = int(rng, 20, 90);
			const last = messages.length - 1;
			return {
				question: `These segments between a laptop and a server were recorded in this order. The ${messages[0].from.toLowerCase()} sent the first one. Who sent the others, and how many bytes of payload did each carry?`,
				tables: [
					{
						head: ['Segment', 'SEQ', 'ACK', 'Sender (L/S)', 'Payload'],
						rows: messages.map(({ from, bytes, seq, ack }, index) => [
							String(first + index),
							String(seq),
							String(ack),
							index === 0
								? from
								: {
										id: `sender-${index}`,
										label: `Sender of segment ${first + index}`,
										format: sender,
										answer: from
									},
							index === last
								? 'unknown'
								: {
										id: `bytes-${index}`,
										label: `Payload of segment ${first + index} in bytes`,
										format: wholeNumber,
										answer: String(bytes)
									}
						])
					}
				],
				explanation: [
					'Each side continues its own SEQ numbers, so similar SEQ numbers belong to the same sender.',
					'The payload is the next ACK number of the other side minus the own SEQ number.',
					...messages
						.slice(0, last)
						.map(
							({ from, bytes, seq }, index) =>
								`Segment ${first + index}, ${from.toLowerCase()}: ${seq + bytes} − ${seq} = ${bytes} bytes.`
						),
					...(repeated > 0
						? [
								`Segments ${first + repeated} and ${first + repeated + 1} are identical: the second one is a retransmission.`
							]
						: []),
					'The payload of the last segment would only be known from the next ACK.'
				]
			};
		},

		segmentation(rng, difficulty) {
			const mss = difficulty === 'easy' ? 1000 : pick(rng, [1200, 1220, 1380, 1440, 1460]);
			const size =
				{
					easy: int(rng, 3, 9) * 1000,
					medium: int(rng, 10, 60) * 1000,
					hard: int(rng, 100, 900) * 1000
				}[difficulty] +
				int(rng, 1, 99) * 10;
			const firstSeq = difficulty === 'easy' ? int(rng, 1, 9) * 100 : int(rng, 101, 9000);
			const { segments, lastSize, lastSeq } = segmentation(size, mss, firstSeq);
			return {
				question: `A file of ${size} bytes is sent over TCP. A segment carries at most ${mss} bytes of it (MSS), and the first one has SEQ ${firstSeq}. All segments are as full as possible.`,
				fields: [
					{
						id: 'segments',
						label: 'Number of segments',
						german: 'Anzahl der Segmente',
						format: number,
						answer: String(segments),
						diagnose: (wrong) =>
							wrong === String(segments - 1)
								? 'The remaining bytes need a segment as well.'
								: undefined
					},
					{
						id: 'last-size',
						label: 'Payload of the last segment in bytes',
						german: 'Nutzdaten des letzten Segments',
						format: number,
						answer: String(lastSize)
					},
					{
						id: 'last-seq',
						label: 'SEQ number of the last segment',
						german: 'Sequenznummer des letzten Segments',
						format: number,
						answer: String(lastSeq),
						diagnose: (wrong) =>
							wrong === String(lastSeq + mss)
								? 'The first segment has not added anything yet.'
								: undefined
					}
				],
				explanation: [
					`${size} / ${mss} = ${(size / mss).toFixed(2)}, rounded up: ${segments} segments.`,
					`The first ${segments - 1} are full, which leaves ${size} − ${segments - 1} · ${mss} = ${lastSize} bytes.`,
					`SEQ counts bytes, not segments: ${firstSeq} + ${segments - 1} · ${mss} = ${lastSeq}.`
				]
			};
		},

		'sequence-space'(rng, difficulty) {
			const [min, max, rate] = { easy: [7, 12, 0], medium: [14, 19, 2], hard: [21, 28, 50] }[
				difficulty
			];
			const width = int(rng, min, max);
			const bytes = 2 ** width;
			const ms = Math.round((bytes * 8) / (rate * 1000));
			return {
				question: `Like TCP, a protocol gives every byte a sequence number, but its field is ${width} bits wide. ${rate ? `The line carries ${rate} Mbit/s, and headers are ignored.` : 'At some point the numbers start again from 0.'}`,
				fields: [
					{
						id: 'bytes',
						label: 'Bytes until the first number repeats (2^n works too)',
						format: number,
						answer: String(bytes)
					},
					...(rate
						? [
								{
									id: 'time',
									label: 'Time until then, in whole milliseconds',
									format: number,
									answer: String(ms),
									diagnose: (wrong: string) =>
										wrong === String(Math.round(bytes / (rate * 1000)))
											? 'The rate is given in bits, so multiply the bytes by 8.'
											: undefined
								}
							]
						: [])
				],
				explanation: [
					`${width} bits give 2^${width} = ${bytes} different numbers, one for each byte. The first number used makes no difference.`,
					...(rate
						? [
								`${bytes} · 8 bits / ${rate * 1000000} bits per second ≈ ${ms} ms. An old segment that is still on its way then could be mistaken for a new one.`
							]
						: [])
				]
			};
		},

		'cumulative-acks'(rng, difficulty) {
			const count = { easy: 4, medium: 5, hard: 7 }[difficulty];
			const bytes = difficulty === 'easy' ? 100 : int(rng, 5, 60) * 10;
			const start = difficulty === 'easy' ? int(rng, 1, 9) * 100 : int(rng, 10, 900);
			const lossCount = difficulty === 'hard' ? 2 : 1;
			// The last segment always arrives, so there is at least one duplicate ACK.
			const lost = shuffle(
				rng,
				Array.from({ length: count - 1 }, (_, index) => index)
			)
				.slice(0, lossCount)
				.sort((a, b) => a - b);
			const arrivals = [
				...Array.from({ length: count }, (_, index) => index).filter(
					(index) => !lost.includes(index)
				),
				...lost
			];
			const acks = cumulativeAcks(start, bytes, arrivals);
			const names = lost.map((index) => index + 1).join(' and ');
			return {
				question: `A server sends ${count} segments of ${bytes} bytes each, the first with SEQ ${start}. ${lost.length > 1 ? `Segments ${names} are` : `Segment ${names} is`} lost and retransmitted after all others have arrived. The laptop uses cumulative ACKs and buffers segments that arrive out of order. Which ACK number does it send after each arrival?`,
				tables: [
					{
						head: ['Arriving segment', 'SEQ', 'ACK from laptop'],
						rows: arrivals.map((segment, index) => [
							`${segment + 1}${lost.includes(segment) ? ' (retransmitted)' : ''}`,
							String(start + segment * bytes),
							{
								id: `ack-${index}`,
								label: `ACK number after segment ${segment + 1}`,
								format: wholeNumber,
								answer: String(acks[index])
							}
						])
					}
				],
				explanation: [
					'A cumulative ACK always names the first byte that is still missing.',
					`Segment ${lost[0] + 1} starts at ${start + lost[0] * bytes}. Until it arrives, the laptop keeps sending this number: those are the duplicate ACKs.`,
					...lost.map((segment, index) => {
						const ack = acks[arrivals.length - lost.length + index];
						return `Segment ${segment + 1} arrives: together with the buffered ones, everything before byte ${ack} is complete, so the ACK is ${ack}.`;
					})
				]
			};
		},

		'duplicate-acks'(rng, difficulty) {
			const count = { easy: 2, medium: 3, hard: 4 }[difficulty];
			const scenarios = shuffle(rng, duplicateAckScenarios).slice(0, count);
			return {
				question:
					'A receiver answers every arriving segment with a cumulative ACK. Can the sender see the same ACK number more than once in these situations?',
				fields: scenarios.map(({ label, answer }, index) => ({
					id: `scenario-${index}`,
					label,
					format: yesNo,
					answer
				})),
				explanation: scenarios.map(({ why }) => why)
			};
		}
	}
};
