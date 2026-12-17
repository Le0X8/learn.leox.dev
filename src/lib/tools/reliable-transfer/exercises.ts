import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const versions = ['rdt 1.0', 'rdt 2.0', 'rdt 2.1', 'rdt 2.2', 'rdt 3.0'] as const;
const mechanisms = [
	'Checksum (Prüfsumme)',
	'Acknowledgment (Bestätigung)',
	'Sequence number (Sequenznummer)',
	'Timer (Zeitgeber)'
] as const;

type Kind = 'mechanisms' | 'versions' | 'situations';

export const reliableTransferQuiz: TrainerDefinition<Kind, never> = {
	slug: 'reliable-transfer',
	kinds: {
		mechanisms: 'Errors and remedies',
		versions: 'Versions of rdt',
		situations: 'What happens next?'
	},
	difficulties: {
		easy: 'Basic ideas',
		medium: 'Differences between versions',
		hard: 'Limits and special cases'
	},
	targetSeconds: { mechanisms: 20, versions: 20, situations: 30 },
	generators: quizGenerators<Kind>({
		mechanisms: {
			easy: classify('Which mechanism serves this purpose?', mechanisms, [
				{
					text: 'Noticing that bits have changed',
					answer: mechanisms[0],
					why: 'The receiver calculates it again and compares.'
				},
				{
					text: 'Telling the sender that a packet arrived',
					answer: mechanisms[1],
					why: 'Without feedback, the sender would not know what to repeat.'
				},
				{
					text: 'Recognizing that a packet has already been received',
					answer: mechanisms[2],
					why: 'A repeated packet carries the same number as the original.'
				},
				{
					text: 'Against which problems does the timer (Zeitgeber) of a sender help?',
					correct: ['A data packet gets lost', 'An acknowledgment gets lost'],
					wrong: [
						'The same packet arrives twice',
						'A message is read by strangers',
						'Packets arrive in the wrong order'
					],
					why: 'In both cases, no reply arrives. The sender can’t tell them apart, so it simply repeats the packet after a while.'
				}
			]),
			medium: [
				...classify('A protocol lacks exactly one mechanism. Which one?', mechanisms, [
					{
						text: 'After a packet gets lost, both sides wait forever.',
						answer: mechanisms[3],
						why: 'The receiver waits for the packet, and the sender for the reply. Only a timeout can end this.'
					},
					{
						text: 'After a damaged ACK, the application gets the same data twice.',
						answer: mechanisms[2],
						why: 'The sender has to repeat the packet to be safe, and the receiver takes it for a new one.'
					},
					{
						text: 'The application sometimes gets data with wrong bits.',
						answer: mechanisms[0],
						why: 'The receiver has no way to notice such errors.'
					},
					{
						text: 'A stop-and-wait protocol uses a channel that can flip bits, but never loses anything. Which mechanisms does it need?',
						correct: [
							'Checksum (Prüfsumme)',
							'Acknowledgment (Bestätigung)',
							'Sequence number (Sequenznummer)'
						],
						wrong: ['Timer (Zeitgeber)'],
						why: 'Damaged packets are noticed and repeated, and the number shows whether a packet is new. Without losses, some reply always arrives, so no timer is needed.'
					}
				])
			],
			hard: [
				{
					text: 'Why is a sequence number of one bit enough for stop-and-wait?',
					answer: 'Only the current and the previous packet can be confused',
					wrong: [
						'There are never more than two packets in a file',
						'The receiver discards every second packet',
						'The timer already tells old and new packets apart well enough'
					],
					why: 'The next packet is only sent once the current one is confirmed. So it is enough to tell “new” from “repeated”.'
				},
				{
					text: 'The timer of a stop-and-wait sender is set too short. What happens?',
					correct: [
						'Packets are repeated unnecessarily',
						'The receiver gets duplicates and discards them'
					],
					wrong: [
						'The application gets some data twice',
						'Some data never reaches the application',
						'The receiver sends no ACK for the duplicates'
					],
					why: 'The data stays correct, because sequence numbers reveal the duplicates. Only capacity is wasted.'
				},
				{
					text: 'Which statements about stop-and-wait are true?',
					correct: [
						'The line is idle while the sender waits',
						'A longer RTT makes it slower',
						'One bit is enough for the sequence number'
					],
					wrong: [
						'Several packets can be on the way at once',
						'The receiver has to sort the packets'
					],
					why: 'Only one packet is sent per round trip. Pipelining (Fließbandverarbeitung) uses the line better, but needs more numbers.'
				}
			]
		},
		versions: {
			easy: classify('Which version of rdt is this?', versions, [
				{
					text: 'It assumes a perfect channel.',
					answer: 'rdt 1.0',
					why: 'Nothing can go wrong, so it only sends and receives.'
				},
				{
					text: 'It is the first one with a checksum and with ACK and NAK.',
					answer: 'rdt 2.0',
					why: 'The channel can now flip bits, but not lose packets.'
				},
				{
					text: 'It is the first one that numbers its packets.',
					answer: 'rdt 2.1',
					why: 'One bit is enough: the numbers alternate between 0 and 1.'
				},
				{
					text: 'It is the first one that works without NAK.',
					answer: 'rdt 2.2',
					why: 'Instead, the receiver confirms the last correct packet once more.'
				},
				{
					text: 'Which statements about rdt 3.0 are true?',
					correct: ['It is the first version with a timer', 'It can handle lost packets'],
					wrong: [
						'It assumes a perfect channel',
						'It sends a NAK after an error',
						'It sends many packets without waiting'
					],
					why: 'The channel can now lose packets as well. It still works without NAK, and waits for each ACK (stop-and-wait).'
				}
			]),
			medium: classify('Which is the first version that can handle this?', versions, [
				{
					text: 'Data packets with flipped bits, if the replies always arrive intact',
					answer: 'rdt 2.0',
					why: 'It detects the error with a checksum, sends a NAK, and the sender repeats the packet.'
				},
				{
					text: 'An ACK with flipped bits',
					answer: 'rdt 2.1',
					why: 'The sender simply repeats the packet, and the sequence number shows that it is a duplicate.'
				},
				{
					text: 'A lost data packet',
					answer: 'rdt 3.0',
					why: 'No reply arrives, and the timer makes the sender try again.'
				},
				{
					text: 'Which versions of rdt can handle damaged data packets, if all replies arrive intact?',
					correct: ['rdt 2.0', 'rdt 2.1', 'rdt 2.2', 'rdt 3.0'],
					wrong: ['rdt 1.0'],
					why: 'All of them have a checksum and repeat damaged packets. Only rdt 1.0 assumes a perfect channel.'
				}
			]),
			hard: [
				{
					text: 'Which versions of rdt use sequence numbers?',
					correct: ['rdt 2.1', 'rdt 2.2', 'rdt 3.0'],
					wrong: ['rdt 1.0', 'rdt 2.0'],
					why: 'They were introduced in 2.1 because a damaged reply forces the sender to repeat a packet, and kept from then on.'
				},
				{
					text: 'Why does rdt 2.2 have to put a number into its ACKs?',
					answer: 'Without NAK, the number shows which packet was fine',
					wrong: [
						'Without a timer, the number shows how old the ACK is',
						'The number tells how many packets are still missing',
						'The number replaces the checksum in the ACK'
					],
					why: 'A repeated ACK for the previous packet has the same effect as a NAK.'
				},
				{
					text: 'Which problems can rdt 3.0 handle?',
					correct: ['Damaged data packets', 'Lost data packets', 'Lost ACKs'],
					wrong: [
						'Very old packets that overtake new ones',
						'Phantom packets from another connection'
					],
					why: 'Checksum, sequence number and timer cover damage and loss. With one bit, a very old or foreign packet can look like the expected one.'
				},
				{
					text: 'What is the actual problem of rdt 2.0?',
					answer: 'It does not consider that ACK and NAK can be damaged',
					wrong: [
						'It does not consider that data packets can be damaged',
						'It sends the next packet without waiting for a reply',
						'It needs a separate timer for every single packet'
					],
					why: 'If the sender repeats the packet just in case, the receiver cannot tell whether it is new.'
				}
			]
		},
		situations: {
			easy: [
				{
					text: 'A receiver in rdt 2.0 finds a wrong checksum. What does it do?',
					answer: 'It sends a NAK',
					wrong: ['It sends an ACK', 'It corrects the bits', 'It waits for a timeout'],
					why: 'NAK stands for negative acknowledgment. The sender then repeats the packet.'
				},
				{
					text: 'A sender in rdt 3.0 gets no reply at all. What does it do?',
					answer: 'It repeats the packet after a timeout',
					wrong: [
						'It sends the next packet',
						'It waits until a reply finally arrives',
						'It closes the connection'
					],
					why: 'It does not need to know whether the packet or its ACK got lost.'
				},
				{
					text: 'A receiver in rdt 2.0 gets an intact packet. What does it do?',
					correct: ['It passes the data to the application', 'It sends an ACK'],
					wrong: ['It sends a NAK', 'It starts a timer', 'It waits for a second copy'],
					why: 'After that, the sender may send the next packet. This principle is called stop-and-wait.'
				}
			],
			medium: [
				{
					text: 'In rdt 3.0, packet 0 arrives, but its ACK gets lost. Which of these events follow?',
					correct: [
						'The timer of the sender expires',
						'The sender repeats packet 0',
						'The receiver sends ACK 0 once more'
					],
					wrong: [
						'The application gets the data a second time',
						'The sender goes on with packet 1 before any ACK arrives'
					],
					why: 'The receiver recognizes the duplicate and discards its data, but has to confirm it. Otherwise, the sender would repeat it forever.'
				},
				{
					text: 'A sender in rdt 2.1 has sent packet 1 and gets a reply that it can’t read. What does it do?',
					answer: 'It sends packet 1 again',
					wrong: ['It sends packet 0', 'It asks for the reply again', 'It waits for a timeout'],
					why: 'The reply may have been ACK or NAK. Repeating is always safe, since the receiver recognizes duplicates.'
				},
				{
					text: 'A sender in rdt 2.2 waits for ACK 1, but gets an intact ACK 0. What does it do?',
					answer: 'It sends packet 1 again',
					wrong: ['It sends packet 0 again', 'It sends the next packet', 'It sends a NAK'],
					why: 'ACK 0 means that the last correct packet was number 0, so packet 1 arrived damaged.'
				}
			],
			hard: [
				{
					text: 'In rdt 3.0, the ACK for packet 1 is so slow that the sender has already repeated the packet. Both copies arrive. What happens?',
					correct: [
						'The application gets the data once',
						'The receiver confirms both copies',
						'The sender ignores the second ACK'
					],
					wrong: [
						'The receiver sends a NAK for the second copy',
						'The connection has to start again'
					],
					why: 'The sequence number shows that the second copy is a duplicate. The receiver still confirms it, since its first ACK might be lost.'
				},
				{
					text: 'A sender in rdt 3.0 waits for ACK 0 and gets ACK 1. What does it do?',
					answer: 'It ignores it and waits for the timeout',
					wrong: [
						'It sends packet 0 again immediately',
						'It sends packet 1 again immediately',
						'It goes on with the next packet'
					],
					why: 'The textbook version does nothing here, since the timer will repeat the packet anyway.'
				},
				(rng) => {
					const rtt = 10 + Math.floor(rng() * 5) * 10;
					const packets = 3 + Math.floor(rng() * 6);
					return {
						text: `Stop-and-wait sends ${packets} packets over a line with an RTT of ${rtt} ms. Transmission times are negligible, and nothing gets lost. When is everything confirmed?`,
						answer: `After ${packets * rtt} ms`,
						wrong: [
							`After ${rtt} ms`,
							`After ${(packets * rtt) / 2} ms`,
							`After ${(packets + 1) * rtt} ms`
						],
						why: `Every packet takes a full round trip: ${packets} · ${rtt} ms = ${packets * rtt} ms. With pipelining, it would be about ${rtt} ms.`
					};
				}
			]
		}
	})
};
