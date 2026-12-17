import {
	int,
	pick,
	shuffle,
	type Difficulty,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { number, wholeNumber } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

/**
 * Packets 0 to `total` − 1 are sent with this window. Those in `lost` (ascending) get lost the first
 * time, all within one window. Timers are long enough for everything else to arrive before.
 */
export function afterLoss(total: number, window: number, lost: readonly number[]) {
	const last = Math.min(total, lost[0] + window) - 1;
	return {
		/** Highest packet sent before a timer runs out. */
		last,
		/** Arrive after the first gap: discarded by go-back-N, buffered by selective repeat. */
		early: last - lost[0] + 1 - lost.length,
		/** Repeated by go-back-N, beginning with the lost one. */
		repeated: last - lost[0] + 1
	};
}

function randomLoss(rng: Rng, difficulty: Difficulty) {
	const window = pick(rng, { easy: [3, 5], medium: [5, 6, 7], hard: [6, 7, 8, 9] }[difficulty]);
	const total = window + int(rng, 2, window + 2);
	const first = int(rng, 1, total - 3);
	const { last } = afterLoss(total, window, [first]);
	const lost =
		difficulty === 'hard' && last > first + 1 ? [first, int(rng, first + 1, last)] : [first];
	return { window, total, lost, ...afterLoss(total, window, lost) };
}

const lostText = (lost: readonly number[]) =>
	lost.length > 1
		? `Packets ${lost.join(' and ')} get lost the first time they are sent`
		: `Packet ${lost[0]} gets lost the first time it is sent`;

/** Microseconds to put a packet on the line. */
export const transmission = (bytes: number, mbitPerSecond: number) => (bytes * 8) / mbitPerSecond;

/** Packets on the way until the first ACK is back, so that the sender never has to wait. */
export const fullWindow = (rtt: number, packet: number) => Math.ceil((rtt + packet) / packet);

const protocols = ['Go-back-N', 'Selective repeat', 'Both', 'Neither'] as const;
const [goBackN, selective, both, neither] = protocols;

type Kind = 'go-back-n' | 'selective-repeat' | 'window-size' | 'utilization' | 'ideas';

export const slidingWindowTrainer: TrainerDefinition<Kind, never> = {
	slug: 'sliding-window',
	kinds: {
		'go-back-n': 'Loss with go-back-N',
		'selective-repeat': 'Loss with selective repeat',
		'window-size': 'Sequence numbers and window size',
		utilization: 'How busy is the line?',
		ideas: 'Compare the protocols'
	},
	difficulties: {
		easy: 'Small windows, one loss',
		medium: 'Larger windows',
		hard: 'Two losses, more steps'
	},
	targetSeconds: {
		'go-back-n': 60,
		'selective-repeat': 60,
		'window-size': 30,
		utilization: 60,
		ideas: 25
	},
	generators: {
		'go-back-n'(rng, difficulty) {
			const { window, total, lost, last, repeated } = randomLoss(rng, difficulty);
			const [first] = lost;
			return {
				question: `A sender uses go-back-N with a window of ${window} packets to send packets 0 to ${total - 1}. ${lostText(lost)}. Everything else arrives in order and long before a timer runs out.`,
				fields: [
					{
						id: 'last',
						label: 'Highest packet number sent before the timeout',
						format: wholeNumber,
						answer: String(last),
						diagnose: (wrong) =>
							wrong === String(window - 1)
								? `The ACKs for the packets before ${first} move the window on.`
								: undefined
					},
					{
						id: 'ack',
						label: 'Packet number in the ACKs that the receiver repeats',
						german: 'Sammelquittung',
						format: wholeNumber,
						answer: String(first - 1)
					},
					{
						id: 'repeated',
						label: 'Packets sent again after the timeout',
						german: 'Wiederholte Pakete',
						format: wholeNumber,
						answer: String(repeated),
						diagnose: (wrong) =>
							wrong === String(lost.length)
								? 'The receiver discarded all packets after the gap.'
								: undefined
					},
					{
						id: 'all',
						label: 'Transmissions in total until everything has arrived',
						format: wholeNumber,
						answer: String(total + repeated)
					}
				],
				explanation: [
					`The ACKs for everything before packet ${first} move the window to ${first}, …, ${first + window - 1}.${last < first + window - 1 ? ` There are only packets up to ${last}.` : ` So the sender gets as far as packet ${last}.`}`,
					`ACK n confirms everything up to packet n. Packet ${first} is missing, so the receiver discards all later ones and repeats ACK ${first - 1}.`,
					`After the timeout, the sender repeats all unconfirmed packets, from ${first} to ${last}: ${repeated} packets.`,
					...(lost.length > 1
						? [
								`Packet ${lost[1]} would have been repeated anyway, so its loss makes no difference.`
							]
						: []),
					`In total: ${total} + ${repeated} = ${total + repeated} transmissions.`
				]
			};
		},

		'selective-repeat'(rng, difficulty) {
			const { window, total, lost, last, early } = randomLoss(rng, difficulty);
			const [first] = lost;
			return {
				question: `A sender uses selective repeat with a window of ${window} packets to send packets 0 to ${total - 1}. ${lostText(lost)}. Everything else arrives in order and long before a timer runs out.`,
				fields: [
					{
						id: 'last',
						label: 'Highest packet number sent before the timeout',
						format: wholeNumber,
						answer: String(last)
					},
					{
						id: 'buffered',
						label: 'Packets in the buffer of the receiver at that time',
						german: 'Gepufferte Pakete',
						format: wholeNumber,
						answer: String(early)
					},
					{
						id: 'repeated',
						label: 'Packets sent again after the timeout',
						german: 'Wiederholte Pakete',
						format: wholeNumber,
						answer: String(lost.length),
						diagnose: (wrong) =>
							wrong === String(last - first + 1)
								? 'That would be go-back-N. Here, the other packets are already confirmed.'
								: undefined
					},
					{
						id: 'base',
						label: 'First number of the window once these are confirmed',
						german: 'Beginn des Sendefensters',
						format: wholeNumber,
						answer: String(last + 1)
					}
				],
				explanation: [
					`The window starts at the oldest unconfirmed packet. It stops at ${first}, so the sender gets as far as packet ${last}.`,
					`The receiver confirms every packet on its own and buffers those behind the gap: ${early} packets.`,
					`Every packet has its own timer. Only ${lost.join(' and ')} ${lost.length > 1 ? 'are' : 'is'} sent again.`,
					`Then everything up to ${last} is confirmed, so the window jumps to ${last + 1}.`
				]
			};
		},

		'window-size'(rng, difficulty) {
			const forward = difficulty === 'easy' || (difficulty === 'medium' && rng() < 0.5);
			if (forward) {
				const width = difficulty === 'easy' ? int(rng, 3, 7) : int(rng, 8, 14);
				return {
					question: `The sequence number field of a protocol is ${width} bits wide. How many numbers are there, and how large may the window be at most?`,
					fields: [
						{
							id: 'numbers',
							label: 'Different sequence numbers (2^n works too)',
							german: 'Sequenznummern',
							format: number,
							answer: String(2 ** width)
						},
						{
							id: 'gbn',
							label: 'Largest window with go-back-N',
							format: number,
							answer: String(2 ** width - 1),
							diagnose: (wrong) =>
								wrong === String(2 ** width)
									? 'If all ACKs of a full window got lost, the receiver would take the repeated packets for new ones.'
									: undefined
						},
						{
							id: 'sr',
							label: 'Largest window with selective repeat',
							format: number,
							answer: String(2 ** (width - 1))
						}
					],
					explanation: [
						`${width} bits give 2^${width} = ${2 ** width} numbers, which are used again and again.`,
						`Go-back-N: the receiver only expects one certain number. One number has to be left over, so the window is at most ${2 ** width - 1}.`,
						`Selective repeat: the receiver accepts a whole window. The old and the new one must not overlap, so half of the numbers is the limit: ${2 ** (width - 1)}.`
					]
				};
			}
			const window = difficulty === 'medium' ? int(rng, 5, 60) : int(rng, 100, 3000);
			const gbn = Math.ceil(Math.log2(window + 1));
			const sr = Math.ceil(Math.log2(2 * window));
			return {
				question: `A sender should be able to have ${window} unconfirmed packets on the way. How many bits does the sequence number need at least?`,
				fields: [
					{
						id: 'gbn',
						label: 'Bits with go-back-N',
						format: wholeNumber,
						answer: String(gbn)
					},
					{
						id: 'sr',
						label: 'Bits with selective repeat',
						format: wholeNumber,
						answer: String(sr)
					}
				],
				explanation: [
					`Go-back-N needs one number more than the window: ${window + 1} ≤ 2^${gbn} = ${2 ** gbn}.`,
					`Selective repeat needs twice as many numbers as the window: ${2 * window} ≤ 2^${sr} = ${2 ** sr}.`
				]
			};
		},

		utilization(rng, difficulty) {
			const bytes = pick(rng, [500, 1250, 1500]);
			const rate = pick(
				rng,
				{ easy: [10], medium: [20, 50, 100], hard: [20, 50, 100] }[difficulty]
			);
			const rtt = (difficulty === 'easy' ? int(rng, 2, 9) : int(rng, 11, 29)) * 1000;
			const packet = transmission(bytes, rate);
			const full = fullWindow(rtt, packet);
			const window = int(rng, Math.ceil(full / 8), Math.floor((full * 3) / 4));
			const percent = Math.round((100 * window * packet) / (rtt + packet));
			const fields: Field[] = [
				{
					id: 'packet',
					label: 'Transmission time of a packet in µs',
					german: 'Übertragungszeit',
					format: number,
					answer: String(packet),
					diagnose: (wrong) =>
						wrong === String(packet / 8)
							? 'The rate is given in bits, so multiply the bytes by 8.'
							: undefined
				},
				{
					id: 'next',
					label: 'Time from the start until the first ACK arrives in µs',
					format: number,
					answer: String(rtt + packet)
				},
				{
					id: 'full',
					label: 'Smallest window that keeps the line busy all the time',
					german: 'Fenstergröße für volle Auslastung',
					format: number,
					answer: String(full)
				}
			];
			if (difficulty === 'hard')
				fields.push({
					id: 'percent',
					label: `Utilization with a window of ${window}, in whole percent`,
					german: 'Auslastung',
					format: wholeNumber,
					answer: String(percent)
				});
			return {
				question: `Packets of ${bytes} bytes are sent over a line with ${rate} Mbit/s and an RTT of ${rtt / 1000} ms. ACKs are so short that their transmission time doesn’t matter, and nothing gets lost.`,
				fields,
				explanation: [
					`${bytes} · 8 bits / ${rate} bits per µs = ${packet} µs.`,
					`The ACK is sent when the last bit has arrived: ${rtt} + ${packet} = ${rtt + packet} µs. With stop-and-wait, the next packet could only be sent then.`,
					`In this time, ${rtt + packet} / ${packet}, rounded up, gives ${full} packets.`,
					...(difficulty === 'hard'
						? [
								`A window of ${window} keeps the line busy for ${window} · ${packet} = ${window * packet} of ${rtt + packet} µs, which is about ${percent}%.`
							]
						: [])
				]
			};
		},

		...quizGenerators<'ideas'>({
			ideas: {
				easy: [
					...classify('Which protocol does this describe?', protocols, [
						{
							text: 'The receiver discards packets that arrive too early.',
							answer: goBackN,
							why: 'It only accepts the packet it is waiting for, so it needs no buffer for others.'
						},
						{
							text: 'The receiver keeps packets that arrive too early.',
							answer: selective,
							why: 'Only the missing packet has to be sent again then.'
						},
						{
							text: 'Several packets may be on the way without an ACK.',
							answer: both,
							why: 'This is called pipelining. The window limits how many there can be.'
						}
					]),
					{
						text: 'Which statements about pipelining are true?',
						correct: [
							'It makes better use of the line than stop-and-wait',
							'It needs more sequence numbers than stop-and-wait'
						],
						wrong: [
							'It makes acknowledgments unnecessary',
							'It shortens the round trip time (RTT)'
						],
						why: 'The sender no longer waits a whole RTT after each packet. In return, it has to buffer and number all packets on the way.'
					}
				],
				medium: [
					...classify('Which protocol does this describe?', protocols, [
						{
							text: 'Each unconfirmed packet has its own timer.',
							answer: selective,
							why: 'Go-back-N only has one timer, for the oldest unconfirmed packet.'
						},
						{
							text: 'An ACK for packet 8 also confirms packet 7.',
							answer: goBackN,
							why: 'Its ACKs are cumulative (Sammelquittung). With selective repeat, every ACK stands for a single packet.'
						},
						{
							text: 'The sender can send as much as it wants without waiting.',
							answer: neither,
							why: 'The window limits the packets on the way. All of them have to be stored in case they get lost.'
						}
					]),
					{
						text: 'An ACK in the middle of a go-back-N transmission gets lost, but the next one arrives in time. Which statements are true?',
						correct: ['Nothing has to be sent again', 'The next ACK confirms both packets'],
						wrong: ['The packet of the lost ACK is repeated', 'The whole window is repeated'],
						why: 'ACKs are cumulative, so a later one includes all earlier packets.'
					}
				],
				hard: [
					{
						text: 'A selective repeat receiver gets a packet it has already passed on. Why does it have to confirm it again?',
						answer: 'The sender’s window is blocked if the ACK was lost',
						wrong: [
							'The sender would otherwise close the connection at once',
							'The packet could contain different data the second time',
							'The receiver can’t know that it has already passed it on'
						],
						why: 'The window of the sender only moves on once its first packet is confirmed.'
					},
					{
						text: 'What goes wrong with selective repeat if the window is larger than half of the sequence numbers?',
						answer: 'An old packet can be taken for a new one',
						wrong: [
							'The sender runs out of timers for its packets',
							'ACKs no longer fit into a single packet',
							'The receiver has to discard every second packet'
						],
						why: 'If all ACKs get lost, the receiver already expects the next window. Some of its numbers would be the same as in the old one.'
					},
					{
						text: 'A satellite link has a long RTT, a high data rate and loses packets now and then. Which statements are true?',
						correct: [
							'Selective repeat repeats far less than go-back-N here',
							'A large window is needed to use the data rate',
							'Stop-and-wait would leave the link idle most of the time'
						],
						wrong: [
							'Go-back-N only repeats the lost packets here',
							'A small window leads to the best utilization'
						],
						why: 'Many packets are on the way at any time. Go-back-N repeats all of them after a single loss.'
					},
					(rng) => {
						const [lost, ...others] = shuffle(rng, [3, 4, 5, 6]);
						const window = others[0] + 3;
						return {
							text: `A go-back-N sender with a window of ${window} has sent all of it, beginning with packet ${lost}. Then ACK ${lost + 1} is the first one to arrive. How many new packets may it send?`,
							answer: '2',
							wrong: ['0', '1', String(window)],
							why: `ACK ${lost + 1} confirms packets ${lost} and ${lost + 1}, so the window moves on by two.`
						};
					}
				]
			}
		})
	}
};
