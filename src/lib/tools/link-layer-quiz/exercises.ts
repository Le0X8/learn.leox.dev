import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const sublayers = [
	'LLC (logical link control)',
	'MAC (media access control)',
	'Physical layer (Bitübertragung)'
] as const;
const [llc, mac, physical] = sublayers;

type Kind = 'tasks' | 'frames' | 'reliability';

export const linkLayerQuiz: TrainerDefinition<Kind, never> = {
	slug: 'link-layer-quiz',
	kinds: {
		tasks: 'Tasks and sublayers',
		frames: 'Frames and adapters',
		reliability: 'Reliable links'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'Who does what?',
		hard: 'Reasons and special cases'
	},
	targetSeconds: { tasks: 20, frames: 20, reliability: 25 },
	generators: quizGenerators<Kind>({
		tasks: {
			easy: [
				{
					text: 'Between which points does the link layer (Sicherungsschicht) transport data?',
					answer: 'Between neighboring nodes',
					wrong: ['Between two applications', 'Between any two hosts', 'Between two providers'],
					why: 'On the way to its destination, a datagram crosses many links, one after the other.'
				},
				{
					text: 'When is media access control necessary?',
					answer: 'When several nodes share a medium',
					wrong: [
						'When a cable is very long',
						'When data is encrypted',
						'When a node has two IP addresses'
					],
					why: 'If two of them send at once, their signals collide. On a cable with one node at each end, nobody gets in the way.'
				},
				{
					text: 'Which of these can be tasks of the link layer?',
					correct: [
						'Framing (Rahmenbildung)',
						'Error detection (Fehlererkennung)',
						'Flow control between neighbors (Flusskontrolle)'
					],
					wrong: ['Finding a path through the Internet', 'Choosing port numbers'],
					why: 'Paths belong to the network layer, ports to the transport layer.'
				}
			],
			medium: [
				...classify('Which part is responsible?', sublayers, [
					{
						text: 'Deciding who may send next on a radio channel',
						answer: mac,
						why: 'It coordinates the access to a shared medium.'
					},
					{
						text: 'Turning bits into light pulses',
						answer: physical,
						why: 'Modulation and clocking (Taktung) belong to the lowest layer.'
					},
					{
						text: 'Repeating a frame that was damaged',
						answer: llc,
						why: 'This sublayer deals with corruption and loss on the link.'
					}
				]),
				{
					text: 'Which of these are point-to-point links (Zweipunktleitungen), which need no coordination?',
					correct: ['A full duplex cable between two routers', 'A PPP connection over a modem'],
					wrong: ['A Wi-Fi channel', 'An old Ethernet bus with many computers'],
					why: 'On the other two, everyone hears everyone (Sammelleitung).'
				}
			],
			hard: [
				{
					text: 'A datagram crosses Wi-Fi, Ethernet and a fiber link. What does the link layer do on this way?',
					answer: 'Every link uses its own protocol and its own frames',
					wrong: [
						'The first frame is passed on unchanged to the end',
						'All links have to agree on one common protocol',
						'Only the last link needs a frame'
					],
					why: 'Every router unpacks the datagram and puts it into a new frame for the next link.'
				},
				{
					text: 'What do flow control on the link layer and in TCP have in common?',
					answer: 'A fast sender must not overload the receiver',
					wrong: [
						'Routers on the way must not be overloaded',
						'The path with the lowest cost is chosen',
						'Both ends of the whole path take part'
					],
					why: 'Only the partners differ: neighbors on one link here, end systems there. Overloaded routers are the subject of congestion control.'
				},
				{
					text: 'Which statements about a half duplex link (halbduplex) are true?',
					correct: [
						'Both ends can send, but not at the same time',
						'Changing the direction costs time'
					],
					wrong: ['Only one of the two ends can ever send', 'It needs two separate channels'],
					why: 'With two channels, the link could be full duplex. A fixed direction would be simplex.'
				}
			]
		},
		frames: {
			easy: [
				{
					text: 'What is a packet of the link layer called?',
					answer: 'Frame (Rahmen)',
					wrong: ['Segment', 'Datagram', 'Message'],
					why: 'Segments belong to TCP, datagrams to IP and UDP, messages to the application.'
				},
				{
					text: 'Which device contains the link layer of a computer?',
					answer: 'The network adapter',
					wrong: ['The hard disk', 'The graphics card', 'The main memory'],
					why: 'The network interface controller (NIC, Netzadapter) takes care of layers 1 and 2, mostly in hardware.'
				},
				{
					text: 'What does a sending adapter add to a datagram?',
					correct: ['A header with MAC addresses', 'Bits for detecting errors'],
					wrong: ['A new IP address', 'A port number'],
					why: 'The check bits are usually in a trailer at the end, as they can be calculated while sending.'
				}
			],
			medium: [
				{
					text: 'What is the difference between a MAC address and an IP address on the way through several networks?',
					answer: 'The MAC addresses change on every link, the IP addresses stay',
					wrong: [
						'The IP addresses change on every link, the MAC addresses stay',
						'Both of them change at every router',
						'Both of them stay the same on the whole way'
					],
					why: 'MAC addresses name the two ends of a link. The IP addresses name the two ends of the whole way (NAT aside).'
				},
				{
					text: 'A frame arrives, but the check bits don’t fit. What does a typical Ethernet adapter do?',
					answer: 'It drops the frame without a message',
					wrong: [
						'It corrects the frame and passes it on',
						'It asks the sender for the frame again',
						'It passes the frame on with a warning'
					],
					why: 'Ethernet leaves repeating to higher layers, such as TCP.'
				},
				{
					text: 'Which steps does the receiving adapter carry out?',
					correct: [
						'It checks the frame for errors',
						'It takes the datagram out of the frame',
						'It hands the datagram to the network layer'
					],
					wrong: ['It chooses the process that gets the data'],
					why: 'The process is found by the transport layer, with the port.'
				}
			],
			hard: [
				{
					text: 'Why are check bits often placed at the end of a frame and not in its header?',
					answer: 'The adapter calculates them while sending',
					wrong: [
						'The header is never checked for errors',
						'Routers may only change the end of a frame',
						'The receiver reads frames from back to front'
					],
					why: 'The hardware shifts the bits through a register, and the result is ready after the last bit.'
				},
				{
					text: 'What speaks for doing the link layer mostly in hardware?',
					correct: [
						'It relieves the processor of the computer',
						'It can keep up with high data rates'
					],
					wrong: ['It can easily be changed later', 'It makes drivers unnecessary'],
					why: 'The operating system sees the adapter as a device and only gets complete frames. It still needs a driver.'
				},
				{
					text: 'What can the sending computer conclude if its adapter reports that a frame was sent over Ethernet?',
					answer: 'Only that it left the adapter',
					wrong: [
						'That the neighbor has checked it',
						'That the destination host has received it',
						'That the application has processed it'
					],
					why: 'Ethernet sends no acknowledgments. Only a confirmation from the other application proves more.'
				}
			]
		},
		reliability: {
			easy: [
				{
					text: 'On which link is it most useful that the link layer repeats damaged frames?',
					answer: 'Wi-Fi',
					wrong: ['Optical fiber', 'A short Ethernet cable', 'A cable inside a data center'],
					why: 'Radio links have many errors. On the others, they are so rare that the effort isn’t worth it.'
				},
				{
					text: 'What do forward error correction codes allow?',
					answer: 'The receiver repairs errors without asking',
					wrong: [
						'The sender knows about errors in advance',
						'The line no longer causes any errors',
						'The data gets shorter than before'
					],
					why: 'The price are additional bits in every frame, even if nothing goes wrong.'
				},
				{
					text: 'How can a link layer deal with errors?',
					correct: [
						'Drop the frame and let a higher layer repeat it',
						'Repeat the frame on this link',
						'Correct it with redundant bits'
					],
					wrong: ['Take another path through the Internet'],
					why: 'Which one fits depends on how often errors occur and how long a repetition takes.'
				}
			],
			medium: [
				{
					text: 'Wi-Fi already repeats damaged frames. Why does TCP still have to check and repeat?',
					answer: 'Packets can also get lost in routers',
					wrong: [
						'Wi-Fi only repeats the frames of UDP',
						'TCP has to repeat each frame at least once',
						'Wi-Fi doesn’t check the headers of TCP'
					],
					why: 'Only the two ends can be sure that everything has arrived. The link layer merely improves one part of the way.'
				},
				{
					text: 'What is the advantage of repeating a frame on the link instead of only with TCP?',
					correct: ['The repetition only crosses one link', 'It happens much sooner'],
					wrong: ['It needs no check bits', 'It also helps against full queues in routers'],
					why: 'TCP would notice the loss only after a round trip or more, and then slow down although there is no congestion.'
				},
				{
					text: 'A probe near Saturn sends images to Earth. Which approach fits best?',
					answer: 'Redundant bits to correct errors',
					wrong: [
						'Stop-and-wait with an ACK for every frame',
						'A single parity bit for every image',
						'No protection, as there are no routers'
					],
					why: 'A repetition would take hours, so forward error correction is worth its additional bits.'
				}
			],
			hard: [
				(rng) => {
					const percent = [10, 20, 25, 50][Math.floor(rng() * 4)];
					const average = 100 / (100 - percent);
					const format = (value: number) => String(Math.round(value * 100) / 100);
					return {
						text: `A radio link loses ${percent}% of all frames and repeats them until they arrive. How many transmissions does a frame need on average?`,
						answer: format(average),
						wrong: [format(average + 1), format(average * 2), String(percent)],
						why: `Each attempt succeeds with a probability of ${format(1 - percent / 100)}, so 1 / ${format(1 - percent / 100)} ≈ ${format(average)} attempts are needed.`
					};
				},
				{
					text: 'What happens to TCP on a radio link that loses frames and doesn’t repeat them?',
					answer: 'It suspects congestion and slows down',
					wrong: [
						'It recognizes the radio link and sends faster',
						'It closes the connection after the first loss',
						'It passes the gaps on to the application'
					],
					why: 'TCP can’t see why a segment is missing. This is one reason why Wi-Fi repeats frames itself.'
				},
				{
					text: 'Which statements about reliability on layers 2 and 4 are true?',
					correct: [
						'Layer 4 checks on the whole way from end to end',
						'Layer 2 checks on a single link',
						'Layer 2 alone can’t guarantee the delivery to the application'
					],
					wrong: ['With a reliable layer 2, layer 4 no longer needs sequence numbers'],
					why: 'Packets can also be lost or overtake each other in between, inside and behind routers.'
				}
			]
		}
	})
};
