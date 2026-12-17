import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators, statements } from '#lib/trainer/quiz.js';

type Kind = 'errors' | 'communication' | 'layers' | 'architectures' | 'switching' | 'addresses';

const errors = [
	'Corruption (Verfälschung)',
	'Loss (Verlust)',
	'Duplicate (Duplikat)',
	'Reordering (Vertauschung)',
	'Phantom (Phantomnachricht)'
] as const;
const [corruption, loss, duplicate, reordering, phantom] = errors;

const whichError = (items: Parameters<typeof classify<(typeof errors)[number]>>[2]) =>
	classify('Which kind of transmission error is this?', errors, items);

const directions = ['Simplex', 'Half duplex (Halbduplex)', 'Full duplex (Vollduplex)'] as const;
const audiences = ['Unicast', 'Multicast', 'Broadcast'] as const;

const layers = [
	'Application layer (Anwendung)',
	'Transport layer (Transport)',
	'Network layer (Vermittlung)',
	'Link layer (Sicherung)',
	'Physical layer (Bitübertragung)'
] as const;
const [application, transport, network, link, physical] = layers;

export const networkBasics: TrainerDefinition<Kind, never> = {
	slug: 'network-basics',
	kinds: {
		errors: 'Transmission errors',
		communication: 'Simplex to broadcast',
		layers: 'Layer models',
		architectures: 'Client-server or peer-to-peer',
		switching: 'Circuit or packet switching',
		addresses: 'Processes, sockets, ports'
	},
	difficulties: {
		easy: 'Definitions',
		medium: 'Everyday examples',
		hard: 'Less obvious cases'
	},
	targetSeconds: {
		errors: 20,
		communication: 20,
		layers: 20,
		architectures: 40,
		switching: 40,
		addresses: 20
	},
	generators: {
		...quizGenerators<'errors' | 'communication' | 'layers' | 'addresses'>({
			errors: {
				easy: whichError([
					{
						text: 'A message arrives, but some of its bits have changed.',
						answer: corruption,
						why: 'Checksums can detect this.'
					},
					{
						text: 'A message never arrives.',
						answer: loss,
						why: 'The sender can only notice this because no acknowledgment arrives in time.'
					},
					{
						text: 'The receiver gets the same message twice, although it was meant to be sent once.',
						answer: duplicate,
						why: 'Sequence numbers let the receiver recognize the second copy.'
					},
					{
						text: 'The second message arrives before the first one.',
						answer: reordering,
						why: 'Sequence numbers let the receiver restore the order.'
					},
					{
						text: 'A message arrives intact, but the receiver should not process it. Which errors may be the reason?',
						correct: ['Duplicate (Duplikat)', 'Phantom (Phantomnachricht)'],
						wrong: ['Loss (Verlust)', 'Corruption (Verfälschung)'],
						why: 'A duplicate has already been processed, and a phantom was never sent in this connection. After a loss, nothing arrives at all.'
					}
				]),
				medium: whichError([
					{
						text: 'A microwave oven disturbs the Wi-Fi signal, so a 1 is read as a 0.',
						answer: corruption,
						why: 'Interference changes single bits or whole groups of them.'
					},
					{
						text: 'The queue of a router is full, so it drops the packet.',
						answer: loss,
						why: 'This is the most common reason for loss in wired networks.'
					},
					{
						text: 'An acknowledgment is delayed, so the sender repeats a message that had already arrived.',
						answer: duplicate,
						why: 'The sender cannot tell a late acknowledgment from a lost message.'
					},
					{
						text: 'Two packets take different routes, and the one sent later is faster.',
						answer: reordering,
						why: 'IP forwards every packet on its own and promises no order.'
					},
					{
						text: 'Two routes lead to the destination, and the queue of a router on one of them is full. Which errors can this cause directly?',
						correct: ['Loss (Verlust)', 'Reordering (Vertauschung)'],
						wrong: ['Corruption (Verfälschung)', 'Phantom (Phantomnachricht)'],
						why: 'The router drops packets that don’t fit into its queue, and the others wait there while later packets overtake them on the other route.'
					}
				]),
				hard: [
					...whichError([
						{
							text: 'A bit flips on the line, and the receiver’s network card discards the frame because of its wrong checksum. What does the application see?',
							answer: loss,
							why: 'The check turns a corrupted message into a lost one, which is easier to handle.'
						},
						{
							text: 'A flipped bit in the address field happens to lead a packet to a host that does not expect anything.',
							answer: phantom,
							why: 'For this host, the message comes out of nowhere. For the intended one, it is lost.'
						},
						{
							text: 'One packet waits in a long queue, while the following ones are sent over a link that has just been added.',
							answer: reordering,
							why: 'Different waiting times are enough to change the order.'
						},
						{
							text: 'A switch loop makes two copies of the same frame reach the destination.',
							answer: duplicate,
							why: 'Copies can also come from the network itself, not only from a sender that repeats a message.'
						},
						{
							text: 'Two errors cancel out in the checksum, so the application processes a wrong number.',
							answer: corruption,
							why: 'Checksums do not detect every error.'
						}
					]),
					{
						text: 'Which of these errors can occur even if every single bit arrives correctly?',
						correct: ['Loss (Verlust)', 'Duplicate (Duplikat)', 'Reordering (Vertauschung)'],
						wrong: ['Corruption (Verfälschung)'],
						why: 'Full queues, repeated messages and different routes do not change any bits. Only corruption means that bits are wrong.'
					}
				]
			},
			communication: {
				easy: [
					...classify('What is it called?', directions, [
						{
							text: 'Data flows in one direction only.',
							answer: directions[0],
							why: 'There is no way back, so the sender gets no feedback.'
						},
						{
							text: 'Both sides can send, but only one at a time.',
							answer: directions[1],
							why: 'They share one channel and have to take turns.'
						},
						{
							text: 'Both sides can send at the same time.',
							answer: directions[2],
							why: 'This often needs a channel for each direction.'
						}
					]),
					...classify('What is it called?', audiences, [
						{
							text: 'A message goes to exactly one receiver.',
							answer: 'Unicast',
							why: 'Most traffic on the Internet is unicast.'
						},
						{
							text: 'A message goes to everyone in the local network.',
							answer: 'Broadcast',
							why: 'Routers do not pass it on, so it stays in the subnet.'
						},
						{
							text: 'Which of these terms describe who receives a message?',
							correct: ['Unicast', 'Multicast', 'Broadcast'],
							wrong: ['Simplex', 'Half duplex (Halbduplex)', 'Full duplex (Vollduplex)'],
							why: 'Unicast reaches one receiver, multicast all members of a group, and broadcast everyone in the local network. The other terms are about the directions.'
						}
					])
				],
				medium: [
					...classify('Simplex or duplex?', directions, [
						{
							text: 'A GPS receiver calculates its position from satellite signals.',
							answer: directions[0],
							why: 'The receiver never answers the satellites.'
						},
						{
							text: 'On a single-lane bridge, traffic lights let cars pass in alternating directions.',
							answer: directions[1],
							why: 'Both directions are possible, but never at the same time.'
						},
						{
							text: 'In a video call, everybody can talk and listen at once.',
							answer: directions[2],
							why: 'Both directions are used simultaneously.'
						}
					]),
					...classify('Who receives it?', audiences, [
						{
							text: 'You log in to a remote computer with SSH.',
							answer: 'Unicast',
							why: 'Only this one computer is addressed.'
						},
						{
							text: 'A laptop asks every device in the subnet which one has a certain IP address.',
							answer: 'Broadcast',
							why: 'This is how ARP works. The laptop does not know the MAC address yet, so it has to ask all.'
						},
						{
							text: 'In which of these cases can both sides send at the same time?',
							correct: ['A phone call', 'A modern Ethernet cable between a PC and a switch'],
							wrong: [
								'Two walkie-talkies on the same channel',
								'A radio station and its listeners'
							],
							why: 'Those two are full duplex (Vollduplex). Walkie-talkies take turns, which is half duplex, and the radio only works in one direction (simplex).'
						}
					])
				],
				hard: [
					...classify('Simplex or duplex?', directions, [
						{
							text: 'All devices in a Wi-Fi network share a channel, and each one waits until it is free.',
							answer: directions[1],
							why: 'A device cannot listen while it is sending on the same channel.'
						},
						{
							text: 'A modern Ethernet cable has separate wires for each direction between computer and switch.',
							answer: directions[2],
							why: 'Because of this, there are no collisions on such a cable.'
						},
						{
							text: 'A temperature sensor without a receiver sends its values every minute.',
							answer: directions[0],
							why: 'It cannot even find out whether anybody received them.'
						}
					]),
					...classify('Who receives it?', audiences, [
						{
							text: 'A server sends the same file to 30 clients over 30 TCP connections.',
							answer: 'Unicast',
							why: 'Every connection has exactly one receiver, so the data is sent 30 times.'
						},
						{
							text: 'A wake-up frame should start a switched-off computer, whose position in the local network no switch knows.',
							answer: 'Broadcast',
							why: 'All devices get the frame, but only the one whose MAC address is inside reacts to it.'
						},
						{
							text: 'A stock exchange sends prices once, and the network copies them for every subscriber.',
							answer: 'Multicast',
							why: 'Only the hosts that joined get a copy, and the sender sends everything just once.'
						}
					]),
					{
						text: 'In which of these cases does a host get a message that was not addressed to it alone?',
						correct: [
							'An ARP request in its subnet',
							'A video stream for a group that it has joined'
						],
						wrong: ['The reply to its DNS query', 'A file from its SSH connection'],
						why: 'ARP requests are broadcast, and streams for groups are multicast. Replies and connections are unicast.'
					}
				]
			},
			layers: {
				easy: classify('Which layer of the TCP/IP model is responsible?', layers, [
					{
						text: 'Finding a way through many networks',
						answer: network,
						why: 'Routers work on this layer, with IP addresses.'
					},
					{
						text: 'Turning bits into electrical, optical or radio signals',
						answer: physical,
						why: 'This layer knows nothing about the meaning of the bits.'
					},
					{
						text: 'Delivering data to the right process on a host',
						answer: transport,
						why: 'Port numbers lead to the socket of the process.'
					},
					{
						text: 'Moving frames between two directly connected devices',
						answer: link,
						why: 'It uses MAC addresses, which are only valid within a network.'
					},
					{
						text: 'Which of these are tasks of the application layer (Anwendungsschicht)?',
						correct: [
							'Defining which messages two programs exchange',
							'Translating names into IP addresses'
						],
						wrong: [
							'Finding a way through many networks',
							'Delivering data to the right process',
							'Turning bits into signals'
						],
						why: 'Its protocols, such as HTTP and DNS, are part of the programs. The other tasks belong to the network, transport and physical layer.'
					}
				]),
				medium: classify('Which layer of the TCP/IP model does this belong to?', layers, [
					{
						text: 'DNS',
						answer: application,
						why: 'It is used by programs and runs on top of UDP.'
					},
					{
						text: 'Ethernet',
						answer: link,
						why: 'Its frames with MAC addresses belong to this layer, although the standard also covers cables.'
					},
					{ text: 'IPv6', answer: network, why: 'Like IPv4, it addresses hosts across networks.' },
					{
						text: 'Port numbers',
						answer: transport,
						why: 'They are part of the UDP and TCP headers.'
					},
					{
						text: 'A repeater that amplifies a signal',
						answer: physical,
						why: 'It does not look at any addresses, only at the signal.'
					},
					{
						text: 'Which of these belong to the transport layer (Transportschicht)?',
						correct: ['TCP', 'UDP'],
						wrong: ['IP', 'HTTP', 'Ethernet'],
						why: 'Both deliver data from process to process. IP belongs to the network layer, HTTP to the application layer, and Ethernet to the link layer.'
					}
				]),
				hard: [
					{
						text: 'Which OSI layers does the application layer of the TCP/IP model combine?',
						answer: '5, 6 and 7',
						wrong: ['6 and 7', '4, 5, 6 and 7', '1, 2 and 3'],
						why: 'Session (Sitzung), presentation (Darstellung) and application (Anwendung). The four layers below correspond to each other.'
					},
					{
						text: 'Which OSI layers have no layer of their own in the TCP/IP model?',
						correct: ['Session (Sitzung)', 'Presentation (Darstellung)'],
						wrong: ['Transport (Transport)', 'Network (Vermittlung)', 'Link (Sicherung)'],
						why: 'Both are part of the application layer there. From bottom to top, the OSI layers are: physical, link, network, transport, session, presentation, application.'
					},
					{
						text: 'A device forwards frames by MAC address, but also routes between subnets. Which layers does it work on?',
						answer: '2 and 3',
						wrong: ['1 and 2', '3 and 4', '2 only'],
						why: 'This is called a layer 3 switch: switching happens on layer 2, routing on layer 3.'
					},
					{
						text: 'A web page is requested over Ethernet. Which header comes first on the cable?',
						answer: 'Ethernet',
						wrong: ['IP', 'TCP', 'HTTP'],
						why: 'Each layer puts its header in front of what it gets from above (Kapselung), so the lowest one is on the outside.'
					},
					{
						text: 'What does an ordinary router do with a packet that it forwards?',
						correct: [
							'It removes the old frame and creates a new one',
							'It reads the destination IP address',
							'It lowers the time to live'
						],
						wrong: [
							'It reads the port numbers to choose the route',
							'It replaces the destination IP address with the next router'
						],
						why: 'A router works on the lower three layers. Only the MAC addresses change on the way, the IP addresses stay (unless NAT is used).'
					}
				]
			},
			addresses: {
				easy: [
					{
						text: 'What is a process (Prozess)?',
						answer: 'A program that is being executed',
						wrong: [
							'A file with machine code',
							'A connection between hosts',
							'A step of a network protocol'
						],
						why: 'The same program can run several times, as several processes.'
					},
					{
						text: 'What is a socket?',
						answer: 'The interface between application and transport layer',
						wrong: [
							'The interface between the network card and the cable',
							'The address of a host within its subnet',
							'A program that waits for incoming connections'
						],
						why: 'Programs write data into a socket and read from it. The operating system takes care of the rest.'
					},
					{
						text: 'Which statements about IP addresses are true?',
						correct: ['They belong to a network interface', 'One host can have several of them'],
						wrong: [
							'They belong to a process',
							'They contain a port number',
							'They are the same as MAC addresses'
						],
						why: 'A laptop with a cable and Wi-Fi has two interfaces, and each of them gets its own address. Processes are told apart by ports.'
					},
					{
						text: 'How many bits does a port number have?',
						answer: '16',
						wrong: ['8', '32', '48'],
						why: 'So there are 2^16 = 65536 ports for each of UDP and TCP.'
					}
				],
				medium: [
					{
						text: 'Which statements about ports are true?',
						correct: [
							'A UDP socket and a TCP socket may use the same number',
							'The operating system picks one for a client',
							'They are part of the transport layer header'
						],
						wrong: [
							'Each network card has its own port numbers from the factory',
							'Routers need them to find the destination host'
						],
						why: 'The IP address leads to the host, and the port to the socket there. UDP and TCP each have their own 65536 numbers.'
					},
					{
						text: 'Which port do web servers use for HTTP without encryption?',
						answer: '80',
						wrong: ['25', '53', '22'],
						why: 'Fixed, well-known ports let clients connect without asking first.'
					},
					{
						text: 'Who usually chooses the port of a client?',
						answer: 'Its operating system',
						wrong: ['The server', 'The nearest router', 'The DNS server'],
						why: 'Any free port will do, as the server learns it from the first message.'
					}
				],
				hard: [
					{
						text: 'Which of these can two different processes on the same host have in common?',
						correct: [
							'The IP address',
							'The program file they were started from',
							'The remote host they talk to'
						],
						wrong: ['The process ID', 'The complete four values of a TCP connection'],
						why: 'Both can run the same program and use the same address and server. Their connections still differ in at least one port.'
					},
					{
						text: 'A process has three browser tabs open with one connection each. How many sockets does it use for them?',
						answer: 'Three',
						wrong: ['One', 'Two', 'Six'],
						why: 'A process can have many sockets. The others at the far end belong to the servers.'
					},
					{
						text: 'Two web server programs on one host should use the same IP address and TCP port. What usually happens?',
						answer: 'The second one gets an error at startup',
						wrong: [
							'They take turns with the connections',
							'Both receive every request',
							'The first one is stopped'
						],
						why: '`bind` fails with “address already in use”, as the system would not know which program to choose.'
					}
				]
			}
		}),

		architectures: statements(
			'Do these statements fit a client-server or a peer-to-peer architecture?',
			['Client-server', 'Peer-to-peer'],
			{
				easy: [
					{
						text: 'The roles of asking and offering are fixed.',
						answer: 'Client-server',
						why: 'Clients ask and servers offer, while peers do both.'
					},
					{
						text: 'One machine has to be switched on all the time.',
						answer: 'Client-server',
						why: 'Clients have to be able to reach their server at any time.'
					},
					{
						text: 'All participants have equal rights.',
						answer: 'Peer-to-peer',
						why: 'A peer is an equal, and there is no special machine among them.'
					},
					{
						text: 'Data flows directly between users’ computers.',
						answer: 'Peer-to-peer',
						why: 'Peers need no machine in the middle to exchange data.'
					}
				],
				medium: [
					{
						text: 'You open the timetable on the website of a railway company.',
						answer: 'Client-server',
						why: 'The browser asks a web server of the company for the timetable.'
					},
					{
						text: 'A mail program fetches new messages.',
						answer: 'Client-server',
						why: 'The messages are stored on a mail server.'
					},
					{
						text: 'Thousands of computers keep copies of a blockchain and pass new blocks on to each other.',
						answer: 'Peer-to-peer',
						why: 'Every node of a blockchain receives blocks and also passes them on.'
					},
					{
						text: 'Two phones exchange photos directly, without an account anywhere.',
						answer: 'Peer-to-peer',
						why: 'No server takes part if the phones talk to each other directly.'
					}
				],
				hard: [
					{
						text: 'The operator has to buy more hardware when more people use the service.',
						answer: 'Client-server',
						why: 'All load lands on machines of the operator, so capacity does not grow by itself.'
					},
					{
						text: 'Access rights can be enforced and data updated in a single place.',
						answer: 'Client-server',
						why: 'Central control is a strength of a server.'
					},
					{
						text: 'Participants come and go, so the same data should be stored several times.',
						answer: 'Peer-to-peer',
						why: 'Nobody can rely on a particular peer being online.'
					},
					{
						text: 'The more people download a file, the more sources there are for it.',
						answer: 'Peer-to-peer',
						why: 'Whoever has parts of a file can upload them, so demand also creates supply.'
					}
				]
			}
		),

		switching: statements(
			'Is this circuit switching (Leitungsvermittlung) or packet switching (Paketvermittlung)?',
			['Circuit', 'Packet'],
			{
				easy: [
					{
						text: 'A fixed path is set up before anything is sent.',
						answer: 'Circuit',
						why: 'The setup comes first with circuits, as in old telephone networks.'
					},
					{
						text: 'The participants have a guaranteed data rate.',
						answer: 'Circuit',
						why: 'A guarantee is only possible if capacity is set aside.'
					},
					{
						text: 'Data is cut into pieces that travel on their own.',
						answer: 'Packet',
						why: 'Each piece carries its destination address.'
					},
					{
						text: 'The Internet works this way.',
						answer: 'Packet',
						why: 'IP routers forward single packets.'
					}
				],
				medium: [
					{
						text: 'While both sides are silent, nobody else can use their share of the line.',
						answer: 'Circuit',
						why: 'The share stays reserved until the connection is closed.'
					},
					{
						text: 'If there is no capacity left, a new call is rejected right away.',
						answer: 'Circuit',
						why: 'The reservation fails during setup. Existing calls are not affected.'
					},
					{
						text: 'Pieces of the same message can arrive in a different order.',
						answer: 'Packet',
						why: 'Independent packets can take different routes.'
					},
					{
						text: 'If too many send at once, waiting times grow.',
						answer: 'Packet',
						why: 'Packets have to queue when a line is busy.'
					}
				],
				hard: [
					{
						text: 'The delay hardly varies, but the line is rarely used to capacity.',
						answer: 'Circuit',
						why: 'Reserved capacity avoids queues and gets wasted during pauses.'
					},
					{
						text: 'If a node on the way fails, the connection has to be set up again.',
						answer: 'Circuit',
						why: 'The failed node held the state and the reservation of the connection.'
					},
					{
						text: 'More users can share a line than it could serve if all were active at once.',
						answer: 'Packet',
						why: 'It is unlikely that all are active at the same moment. This is statistical multiplexing.'
					},
					{
						text: 'Every unit of data needs some extra bytes for addressing.',
						answer: 'Packet',
						why: 'The header is the price for packets that need no setup.'
					}
				]
			}
		)
	}
};
