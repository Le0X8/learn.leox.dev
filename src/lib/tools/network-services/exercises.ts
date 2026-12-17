import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const primitives = [
	'Request (Anforderung)',
	'Indication (Anzeige)',
	'Response (Antwort)',
	'Confirmation (Bestätigung)'
] as const;
const [request, indication, response, confirmation] = primitives;

const qualities = [
	'Performance (Leistung)',
	'Dependability (Verlässlichkeit)',
	'Security (Datensicherheit)',
	'Cost (Kosten)'
] as const;
const [performance, dependability, security, cost] = qualities;

type Kind = 'distributed' | 'services' | 'context' | 'quality' | 'protocols';

export const networkServicesQuiz: TrainerDefinition<Kind, never> = {
	slug: 'network-services',
	kinds: {
		distributed: 'Distributed systems',
		services: 'Using a service',
		context: 'With or without a connection',
		quality: 'Quality of service',
		protocols: 'Protocols and data units'
	},
	difficulties: {
		easy: 'Definitions',
		medium: 'Apply them to examples',
		hard: 'Less obvious cases'
	},
	targetSeconds: { distributed: 25, services: 20, context: 20, quality: 20, protocols: 25 },
	generators: quizGenerators<Kind>({
		distributed: {
			easy: [
				{
					text: 'What is a distributed system (verteiltes System)?',
					answer: 'An application whose parts communicate over a network',
					wrong: [
						'A computer whose memory is divided among several users',
						'A cable that connects more than two computers with each other',
						'A program that was installed on many computers independently'
					],
					why: 'Its components run on the nodes of a computer network (Rechnernetz) and only cooperate by sending messages.'
				},
				{
					text: 'What is a computer network (Rechnernetz)?',
					answer: 'Independent computers that are connected',
					wrong: [
						'Several processors that share the same memory',
						'An application that runs on many computers',
						'All programs that can access the Internet'
					],
					why: 'The network is the basis, a distributed system is an application on top of it.'
				},
				{
					text: 'What is typical of a distributed system?',
					correct: [
						'Its parts work concurrently (nebenläufig)',
						'Messages between its parts can get lost'
					],
					wrong: [
						'All parts always know the state of the whole system',
						'All parts share one clock',
						'All parts fail at the same time'
					],
					why: 'Every node only has a partial view (partielle Sicht) and controls itself.'
				}
			],
			medium: [
				{
					text: 'Why does no node know the exact state of the whole system at this moment?',
					answer: 'News from other nodes is always old',
					wrong: [
						'Nodes are not allowed to ask each other',
						'The state is too secret to be sent',
						'Every node uses another programming language'
					],
					why: 'Messages take time, and the others go on in the meantime. Freezing all of them for a snapshot would be expensive.'
				},
				{
					text: 'Parts of a system are loosely coupled (lose gekoppelt). What does that mean?',
					correct: [
						'They communicate rarely',
						'They hardly have to wait for each other',
						'One of them can fail without stopping all others'
					],
					wrong: ['They run on the same processor', 'They use the same variables'],
					why: 'Communication is slow and unreliable compared to local work, so it pays off to need little of it.'
				},
				{
					text: 'In a group chat without a server, one phone loses its connection. What is a typical consequence?',
					answer: 'Their histories differ for a while',
					wrong: [
						'All phones stop until it is back',
						'All phones notice it in the same instant',
						'The messages of the others are deleted'
					],
					why: 'Fault tolerance (Fehlertoleranz) and differing states belong together in systems without central control.'
				}
			],
			hard: [
				{
					text: 'Two servers should switch to a new version together, but their messages may get lost. After which message are both certain that the other one joins in?',
					answer: 'After none, however many they send',
					wrong: [
						'After the first confirmation has arrived',
						'After both have sent one confirmation',
						'After the tenth message in a row'
					],
					why: 'Whoever sends the last message doesn’t know whether it arrived. If it is confirmed, the confirmation is the new last message. This is known as the two generals’ problem.'
				},
				{
					text: 'Why can TCP be called reliable, although no protocol can guarantee an agreement in a limited time?',
					answer: 'It repeats data, but promises no time limit',
					wrong: [
						'It sends everything over two lines at the same time',
						'It only uses lines that never lose anything',
						'It checks in advance that nothing will be lost'
					],
					why: 'Reliable means: everything in the right order or an error in the end. Even then, the sender can’t be sure what the other program has processed.'
				},
				{
					text: 'Which statements about distributed systems are true?',
					correct: [
						'A slow node and a failed one look the same from outside at first',
						'More nodes can increase availability (Verfügbarkeit)'
					],
					wrong: [
						'Distribution can be hidden from programs completely',
						'More nodes make a common state easier'
					],
					why: 'A timeout is only a guess. Delays and failures always show through in the end.'
				}
			]
		},
		services: {
			easy: [
				...classify('A service (Dienst) is used. Which event is it?', primitives, [
					{
						text: 'The user of the service starts it.',
						answer: request,
						why: 'The initiator calls the service at its service access point.'
					},
					{
						text: 'The partner on the other side learns that something has arrived for it.',
						answer: indication,
						why: 'The service provider (Diensterbringer) reports the request there.'
					},
					{
						text: 'The initiator learns that the partner has answered.',
						answer: confirmation,
						why: 'It is the last of the four events, and only exists in confirmed services.'
					}
				]),
				{
					text: 'Which events only occur in a confirmed service (bestätigter Dienst)?',
					correct: [response, confirmation],
					wrong: [request, indication],
					why: 'An unconfirmed service ends when the partner is told. The initiator never learns whether it worked.'
				}
			],
			medium: [
				...classify(
					'You order a pizza by phone app. Which event of a confirmed service is it like?',
					primitives,
					[
						{
							text: 'The order shows up on the screen in the kitchen.',
							answer: indication,
							why: 'Your request reaches the partner.'
						},
						{
							text: 'The cook taps “accept”.',
							answer: response,
							why: 'The partner answers, still on its own side.'
						},
						{
							text: 'Your phone shows “Your order was accepted”.',
							answer: confirmation,
							why: 'The answer has arrived at the initiator.'
						}
					]
				),
				{
					text: 'What do you need to know to use a communication service?',
					correct: ['Its service access point (Dienstzugangspunkt)', 'The address of the partner'],
					wrong: ['The protocol that the provider uses inside', 'The path that the messages take'],
					why: 'The inside of the provider stays hidden. It doesn’t interpret the messages, either.'
				}
			],
			hard: [
				{
					text: 'In which order do the events of a confirmed service occur?',
					answer: 'Request, indication, response, confirmation',
					wrong: [
						'Request, response, indication, confirmation',
						'Request, confirmation, indication, response',
						'Indication, request, confirmation, response'
					],
					why: 'The first and the last one are on the side of the initiator, the two in the middle on the side of the partner.'
				},
				{
					text: 'What is the difference between horizontal and vertical communication?',
					answer: 'Horizontal: between partners. Vertical: between user and provider',
					wrong: [
						'Horizontal: between user and provider. Vertical: between partners',
						'Horizontal: over cables. Vertical: over satellites',
						'Horizontal: within a country. Vertical: between countries'
					],
					why: 'Partners only seem to talk directly. In fact, everything goes down to the provider and up again on the other side.'
				},
				{
					text: 'A service can be seen as a queue (Warteschlange) between partners. Which order of delivery may such a service have?',
					correct: [
						'In the order of sending (FIFO)',
						'Important messages first',
						'Random, if it makes no promises'
					],
					wrong: ['A message before it was sent'],
					why: 'TCP is like a FIFO queue for each direction. UDP promises no order at all.'
				}
			]
		},
		context: {
			easy: [
				...classify(
					'Is there a context (connection), or is every message on its own?',
					['With context', 'Without context'] as const,
					[
						{
							text: 'First a connection is set up, at the end it is closed.',
							answer: 'With context',
							why: 'Setup, communication and closing are the three phases.'
						},
						{
							text: 'Each message contains everything that is needed to deliver it.',
							answer: 'Without context',
							why: 'The service doesn’t have to remember anything, so it is stateless (zustandslos).'
						}
					]
				),
				{
					text: 'Which of these protocols keep a state for each connection?',
					correct: ['TCP'],
					wrong: ['UDP', 'IP'],
					why: 'UDP and IP treat each datagram independently. TCP remembers sequence numbers, windows and timers.'
				}
			],
			medium: [
				...classify(
					'Is there a context (connection), or is every message on its own?',
					['With context', 'Without context'] as const,
					[
						{
							text: 'You send a postcard from your holiday.',
							answer: 'Without context',
							why: 'It carries the complete address and could also arrive after the next one.'
						},
						{
							text: 'You share your screen in a video meeting.',
							answer: 'With context',
							why: 'Everything you show belongs to the meeting that was set up before.'
						},
						{
							text: 'A DNS query is sent in a single datagram.',
							answer: 'Without context',
							why: 'It uses UDP. The server forgets the query after answering it.'
						}
					]
				),
				{
					text: 'What are advantages of communication without context?',
					correct: ['No time is lost for a setup', 'The service has nothing to remember'],
					wrong: ['Messages can contain less addressing', 'The order is always kept'],
					why: 'In return, every message has to carry the full address, and nobody notices missing ones.'
				}
			],
			hard: [
				{
					text: 'IP works without context, TCP with context. How can TCP run on top of IP?',
					answer: 'Only the end systems store its state',
					wrong: [
						'Routers store the state for TCP packets only',
						'IP sets up a connection if TCP asks for it',
						'TCP packets are not sent in IP datagrams'
					],
					why: 'Therefore, such a connection is called virtual. Routers in between see nothing but single datagrams.'
				},
				{
					text: 'HTTP is stateless, but uses TCP. What follows from this?',
					correct: [
						'The connection has a state, but requests don’t depend on each other',
						'A request has to contain everything the server needs to know'
					],
					wrong: [
						'HTTP can’t be used with connections',
						'The server has to remember all earlier requests'
					],
					why: 'Every layer can have or not have a context of its own. Cookies bring back a state to HTTP.'
				},
				{
					text: 'A server with state crashes and restarts. What is the disadvantage compared to a stateless one?',
					answer: 'Its clients have to connect again',
					wrong: [
						'Its clients get new IP addresses',
						'It can only talk to one client from now on',
						'It has to use another port'
					],
					why: 'A stateless server simply goes on with the next request.'
				}
			]
		},
		quality: {
			easy: [
				...classify(
					'Which group of quality parameters (Dienstgüte) does it belong to?',
					qualities,
					[
						{
							text: 'The delay of a message',
							answer: performance,
							why: 'Delay and throughput (Durchsatz) are the most important values here.'
						},
						{
							text: 'The share of time in which a service can be used',
							answer: dependability,
							why: 'This is availability (Verfügbarkeit).'
						},
						{
							text: 'Nobody else can read the message',
							answer: security,
							why: 'This is confidentiality (Vertraulichkeit).'
						}
					]
				),
				{
					text: 'Which of these describe the performance of a connection?',
					correct: ['Throughput (Durchsatz)', 'Delay (Verzögerung)'],
					wrong: ['Authenticity', 'Monthly fee', 'Integrity'],
					why: 'A connection can have a high throughput and still a long delay, such as one over a satellite.'
				}
			],
			medium: [
				...classify('Which group of quality parameters (Dienstgüte) is affected?', qualities, [
					{
						text: 'Somebody changes the amount in a bank transfer on the way.',
						answer: security,
						why: 'The integrity (Integrität) is violated on purpose.'
					},
					{
						text: 'A provider charges for every gigabyte abroad.',
						answer: cost,
						why: 'Besides a basic fee, there can be costs per use.'
					},
					{
						text: 'One in a thousand packets gets lost on a radio link.',
						answer: dependability,
						why: 'Loss, corruption and reordering concern the reliability (Zuverlässigkeit).'
					}
				]),
				{
					text: 'A truck with hard disks drives 600 km in 7 hours. How does it compare to a fiber line?',
					correct: ['Its throughput can be very high', 'Its delay is very high'],
					wrong: ['Its delay is lower', 'Its throughput is always lower'],
					why: 'Throughput and delay are independent of each other. Cloud providers really offer such transports.'
				}
			],
			hard: [
				{
					text: 'Which measure improves dependability, but costs performance?',
					answer: 'Every single message is confirmed',
					wrong: [
						'Messages are sent without a checksum',
						'A slow line is replaced by a faster one',
						'Messages are no longer encrypted'
					],
					why: 'Waiting for each confirmation makes losses visible, but leaves the line idle for a whole round trip.'
				},
				{
					text: 'A message is encrypted, but has no signature or checksum. What isn’t protected?',
					correct: [
						'Its integrity (Integrität)',
						'Its authenticity (Authentizität)',
						'Its arrival at the receiver'
					],
					wrong: ['Its confidentiality (Vertraulichkeit)'],
					why: 'Encryption only hides the content. The other goals need mechanisms of their own.'
				},
				{
					text: 'A service is down for a total of about nine hours per year. How high is its availability?',
					answer: 'About 99.9%',
					wrong: ['About 99%', 'About 99.99%', 'About 90%'],
					why: 'A year has 8760 hours, and 9 / 8760 is about 0.1%.'
				}
			]
		},
		protocols: {
			easy: [
				{
					text: 'What does a communication protocol define?',
					correct: ['The format of messages', 'The order of messages', 'How to react to messages'],
					wrong: ['The programming language', 'The operating system of both sides'],
					why: 'It consists of syntax (formats) and semantics (meaning and behavior). Implementations can differ.'
				},
				{
					text: 'What are the standards of the Internet published as?',
					answer: 'RFCs (Requests for Comments)',
					wrong: [
						'ISPs (Internet Service Providers)',
						'PDUs (Protocol Data Units)',
						'SLAs (Service Level Agreements)'
					],
					why: 'They are written in working groups of the IETF and can be read by everyone.'
				},
				{
					text: 'What is the difference between a service and a protocol?',
					answer: 'The service is what a layer offers, the protocol is how it does it',
					wrong: [
						'The protocol is what a layer offers, the service is how it does it',
						'A service is used by people, a protocol only by routers',
						'A service needs a connection, a protocol works without one'
					],
					why: 'So a protocol can be replaced without changing the layers above, as long as the service stays the same.'
				}
			],
			medium: [
				{
					text: 'A PDU of layer N consists of which parts?',
					correct: ['Control information of layer N (header)', 'Data of layer N + 1'],
					wrong: ['The header of layer N − 1', 'The source code of layer N'],
					why: 'Every layer adds its protocol control information (PCI) to the data it gets. The data is called service data unit (SDU).'
				},
				{
					text: 'An IP packet is handed over to the link layer. What is it there?',
					answer: 'User data (Nutzdaten) that it doesn’t look at',
					wrong: [
						'Control information, which the link layer adapts',
						'A frame that is sent without any changes',
						'A new connection that has to be confirmed'
					],
					why: 'The link layer puts its own header and trailer around it. This is encapsulation (Kapselung).'
				},
				{
					text: 'Many manufacturers use an interface of one company, until everyone expects it. No committee has ever decided on it. What is it?',
					answer: 'A de facto standard',
					wrong: ['An official standard', 'A proprietary protocol', 'A request for comments'],
					why: 'It has become established by its use. Proprietary protocols are not disclosed and stay within the products of one manufacturer.'
				}
			],
			hard: [
				(rng) => {
					const data = 50 + Math.floor(rng() * 20) * 10;
					const [transport, network, link] = rng() < 0.5 ? [8, 20, 18] : [20, 40, 18];
					return {
						text: `An application sends ${data} bytes. The headers of the transport, network and link layer have ${transport}, ${network} and ${link} bytes, including trailers. How large is the PDU of the network layer?`,
						answer: `${data + transport + network} bytes`,
						wrong: [
							`${data + transport + network + link} bytes`,
							`${data + transport} bytes`,
							`${data + network} bytes`
						],
						why: `It contains its own header and everything from above: ${data} + ${transport} + ${network}. The link layer comes later.`
					};
				},
				{
					text: 'Which statements about layers are true?',
					correct: [
						'Layer N uses the service of layer N − 1',
						'Layer N offers a service to layer N + 1',
						'Entities of the same layer talk to each other by a protocol'
					],
					wrong: ['Layer N reads the header of layer N + 1'],
					why: 'Partners in the same layer are called peer entities. They use the layer below as a basic service (Basisdienst).'
				},
				{
					text: 'A company replaces its Wi-Fi with cables. Why do the browsers still work without any changes?',
					answer: 'The service of the network layer stays the same',
					wrong: [
						'Browsers contain a protocol for every medium',
						'Wi-Fi and cables use exactly the same signals',
						'The web server notices it and adapts its pages'
					],
					why: 'Only the two lowest layers are affected. This is why layers are separated.'
				}
			]
		}
	})
};
