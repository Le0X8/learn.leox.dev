import {
	int,
	pick,
	shuffle,
	type Difficulty,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { choice, wholeNumber } from '#lib/trainer/formats.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { blockSize, formatCidr, formatIp, networkOf } from '../cidr-trainer/ipv4';
import { firstMatch, lookup, type Packet, type Route, type Rule } from './forwarding';

/** Networks inside each other, a neighbor of them, and a default route. */
function randomRoutes(rng: Rng, difficulty: Difficulty): Route[] {
	const prefixes = {
		easy: [8, 16, 24],
		medium: [int(rng, 12, 15), int(rng, 17, 20), int(rng, 22, 24)],
		hard: [int(rng, 9, 13), int(rng, 14, 18), int(rng, 19, 22), int(rng, 25, 27)]
	}[difficulty];
	const address = int(rng, 20, 190) * 2 ** 24 + int(rng, 0, 2 ** 24 - 1);
	const nested = prefixes.map((prefix) => ({ ip: networkOf(address, prefix), prefix }));
	const middle = nested[1];
	const neighbor = { ip: (middle.ip ^ blockSize(middle.prefix)) >>> 0, prefix: middle.prefix };
	const links = shuffle(
		rng,
		Array.from({ length: prefixes.length + 2 }, (_, index) => index + 1)
	);
	return [...nested, neighbor, { ip: 0, prefix: 0 }].map((route, index) => ({
		...route,
		link: links[index]
	}));
}

/** An address in this network for which no longer prefix fits, if there is one. */
function addressFor(rng: Rng, routes: readonly Route[], route: Route): number {
	let address = 0;
	for (let attempt = 0; attempt < 30; attempt++) {
		address = route.prefix
			? route.ip + int(rng, 1, blockSize(route.prefix) - 2)
			: int(rng, 20, 190) * 2 ** 24 + int(rng, 1, 2 ** 24 - 2);
		if (lookup(routes, address) === route) break;
	}
	return address;
}

const actions = {
	drop: 'Drop',
	controller: 'Send to controller',
	ports: ['Forward to port 1', 'Forward to port 2', 'Forward to port 3']
} as const;

const describeMatch = ({ source, destination, port }: Partial<Packet>) => [
	source ?? '*',
	destination ?? '*',
	port === undefined ? '*' : String(port)
];

function randomFlowTable(rng: Rng, difficulty: Difficulty) {
	const net = `10.${int(rng, 1, 250)}.${int(rng, 1, 250)}`;
	const hosts = shuffle(rng, [11, 12, 13, 14, 15, 16]).map((host) => `${net}.${host}`);
	const [client, guest, web, mail] = hosts;
	const services = shuffle(rng, [22, 25, 443, 8080]);
	const ports = shuffle(rng, actions.ports);
	const rules: Rule[] = [
		{ match: { source: guest, destination: mail }, action: actions.drop },
		{ match: { destination: web, port: services[0] }, action: ports[0] },
		{ match: { source: client }, action: ports[1] },
		{ match: { destination: web }, action: ports[2] },
		{ match: { port: services[1] }, action: actions.drop },
		{ match: {}, action: actions.controller }
	];
	const [from, count] = { easy: [2, 2], medium: [1, 3], hard: [0, 4] }[difficulty];
	// The last rule fits everything, so only the others change places.
	const table = [...shuffle(rng, rules.slice(from, -1)), rules.at(-1)!];
	const seen = new Set<string>();
	const packets: Packet[] = [];
	while (packets.length < count) {
		const packet = {
			source: pick(rng, [client, guest, hosts[4]]),
			destination: pick(rng, [web, web, mail, hosts[5]]),
			port: pick(rng, services.slice(0, 3))
		};
		const key = JSON.stringify(packet);
		if (!seen.has(key)) packets.push(packet);
		seen.add(key);
	}
	return { table, packets };
}

const planes = ['Data plane (Datenebene)', 'Control plane (Steuerungsebene)'] as const;
const [dataPlane, controlPlane] = planes;

type Kind = 'lookup' | 'flow-table' | 'planes' | 'inside' | 'service';

export const routerTrainer: TrainerDefinition<Kind, never> = {
	slug: 'router-trainer',
	kinds: {
		lookup: 'Longest prefix matching',
		'flow-table': 'Match and action',
		planes: 'Forwarding or routing',
		inside: 'Inside a router',
		service: 'What the network layer promises'
	},
	difficulties: {
		easy: 'Whole octets, basic terms',
		medium: 'Arbitrary prefixes, more rules',
		hard: 'Many overlapping entries'
	},
	targetSeconds: { lookup: 50, 'flow-table': 45, planes: 20, inside: 20, service: 25 },
	generators: {
		lookup(rng, difficulty) {
			const routes = randomRoutes(rng, difficulty);
			const count = difficulty === 'hard' ? 4 : 3;
			const asked = shuffle(rng, routes).slice(0, count);
			const addresses = [...new Set(asked.map((route) => addressFor(rng, routes, route)))];
			const shown = shuffle(rng, routes.slice(0, -1));
			const name = ({ ip, prefix }: Route) =>
				prefix ? formatCidr(ip, prefix) : 'the default route';
			return {
				question:
					'A router uses longest prefix matching (längster passender Präfix) with this forwarding table. Through which link does it send packets to these addresses?',
				givenTables: [
					{
						head: ['Destination', 'Link'],
						rows: [
							...shown.map((route) => [name(route), String(route.link)]),
							['otherwise', String(routes.at(-1)!.link)]
						]
					}
				],
				tables: [
					{
						head: ['Destination address', 'Link'],
						rows: addresses.map((address, index) => [
							formatIp(address),
							{
								id: `link-${index}`,
								label: `Link for ${formatIp(address)}`,
								format: wholeNumber,
								answer: String(lookup(routes, address).link),
								diagnose: (wrong) => {
									const other = routes.find(({ link }) => String(link) === wrong);
									return other && (!other.prefix || networkOf(address, other.prefix) === other.ip)
										? 'This entry fits, but there is another one with a longer prefix.'
										: undefined;
								}
							}
						])
					}
				],
				explanation: [
					'Several entries can fit. The one with the longest prefix is the most specific, so it wins. The order in the table doesn’t matter.',
					...addresses.map((address) => {
						const best = lookup(routes, address);
						const others = routes.filter(
							(route) =>
								route !== best && route.prefix && networkOf(address, route.prefix) === route.ip
						);
						return `${formatIp(address)}: ${
							best.prefix ? `${name(best)} fits` : 'no prefix fits, so the last entry applies'
						}${others.length ? `, and so ${others.length > 1 ? 'do' : 'does'} ${others.map(name).join(' and ')}, but with fewer bits` : ''}. Link ${best.link}.`;
					})
				]
			};
		},

		'flow-table'(rng, difficulty) {
			const { table, packets } = randomFlowTable(rng, difficulty);
			const format = choice([...actions.ports, actions.drop, actions.controller]);
			return {
				question:
					'An OpenFlow switch has this flow table (Flusstabelle). The topmost rule that fits a packet applies, and * fits everything. What happens to the packets?',
				givenTables: [
					{
						caption: 'Flow table',
						head: ['Rule', 'Source', 'Destination', 'TCP port', 'Action'],
						rows: table.map(({ match, action }, index) => [
							String(index + 1),
							...describeMatch(match),
							action
						])
					},
					{
						caption: 'Packets',
						head: ['Packet', 'Source', 'Destination', 'TCP port'],
						rows: packets.map((packet, index) => [String(index + 1), ...describeMatch(packet)])
					}
				],
				fields: packets.map((packet, index) => ({
					id: `packet-${index + 1}`,
					label: `Packet ${index + 1}`,
					format,
					answer: table[firstMatch(table, packet)].action
				})),
				explanation: [
					'All fields of a rule have to fit. Unlike an ordinary router, the switch can also look at the source, the ports and other fields (generalisierte Weiterleitung).',
					...packets.map((packet, index) => {
						const rule = firstMatch(table, packet);
						return `Packet ${index + 1}: rule ${rule + 1} is the first one that fits. ${table[rule].action}.`;
					})
				]
			};
		},

		...quizGenerators<'planes' | 'inside' | 'service'>({
			planes: {
				easy: [
					...classify('Which part of the network layer is this?', planes, [
						{
							text: 'A packet is moved from an input to the right output.',
							answer: dataPlane,
							why: 'This is forwarding (Weiterleitung), a local decision in a single router.'
						},
						{
							text: 'Paths through the whole network are calculated.',
							answer: controlPlane,
							why: 'This is routing. Its result are the entries of the forwarding tables.'
						}
					]),
					{
						text: 'What does a router need to forward a packet?',
						correct: ['The destination address of the packet', 'Its own forwarding table'],
						wrong: [
							'The table of the next router',
							'The complete path of the packet',
							'The port numbers of the packet'
						],
						why: 'Every router only decides about the next hop. The next router looks it up again in its own table.'
					}
				],
				medium: [
					...classify('Which part of the network layer is this?', planes, [
						{
							text: 'It has to keep up with the speed of the line, so it is usually done in hardware.',
							answer: dataPlane,
							why: 'A decision has to be made for every single packet, often within nanoseconds.'
						},
						{
							text: 'Two routers exchange OSPF messages about a broken line.',
							answer: controlPlane,
							why: 'Routing protocols keep the tables up to date. This takes milliseconds to seconds.'
						}
					]),
					{
						text: 'What is special about software defined networking (SDN)?',
						correct: [
							'A controller calculates the tables outside the routers',
							'Routers mainly forward and follow the installed rules'
						],
						wrong: [
							'Every packet takes a detour through the controller',
							'Routers no longer need any tables'
						],
						why: 'Control plane and data plane are separated. An agent in each router installs what the controller sends.'
					}
				],
				hard: [
					{
						text: 'The connection between an SDN controller and its switches breaks down. What happens at first?',
						answer: 'Packets are still forwarded by the rules that are installed',
						wrong: [
							'All packets are dropped until it is back',
							'The switches calculate new paths with Dijkstra’s algorithm',
							'Packets are sent through all outputs at once'
						],
						why: 'The data plane works on its own for a while, but it can’t react to new situations.'
					},
					{
						text: 'Which of these jobs can one OpenFlow switch do, depending on its rules?',
						correct: [
							'Forward by MAC address like a switch',
							'Block certain ports like a firewall',
							'Rewrite addresses and ports like NAT'
						],
						wrong: ['Guarantee that no packet is ever lost'],
						why: 'All of these are combinations of match and action on fields of layers 2 to 4.'
					},
					{
						text: 'A router table is missing an entry for a network, although the line to it works. Which part has failed?',
						answer: controlPlane,
						wrong: [dataPlane, 'The transport layer', 'The switching fabric'],
						why: 'Forwarding does exactly what the table says. Filling in the table is the job of routing.'
					}
				]
			},
			inside: {
				easy: [
					{
						text: 'Which part connects the inputs of a router to its outputs?',
						answer: 'The switching fabric',
						wrong: ['The routing processor', 'The output queue', 'The line termination'],
						why: 'It can be built with shared memory (Speicher), a bus or a crossbar (Kreuzschienenverteiler).'
					},
					{
						text: 'What does a router do if more packets arrive for an output than it can send?',
						answer: 'It puts them into a queue',
						wrong: [
							'It sends them back to the source',
							'It sends them through another output',
							'It combines them into one packet'
						],
						why: 'Queues (Warteschlangen) bridge short peaks. If they are full, packets get lost.'
					},
					{
						text: 'Which of these are common types of switching fabrics?',
						correct: ['Memory', 'Bus', 'Crossbar'],
						wrong: ['Token', 'Checksum'],
						why: 'Memory and bus can only transfer one packet at a time. A crossbar can do several at once if inputs and outputs differ.'
					}
				],
				medium: [
					{
						text: 'What does an input port of a router do with a packet that has just arrived?',
						correct: [
							'It ends the link layer protocol of the line',
							'It looks up the output in the forwarding table'
						],
						wrong: [
							'It exchanges routes with the neighbors',
							'It puts the fragments of the packet together',
							'It chooses the order of packets on the outgoing line'
						],
						why: 'Every input has a copy of the table, so that it doesn’t have to ask the processor. The order is chosen at the output (Scheduling).'
					},
					{
						text: 'Where does the copy of the forwarding table in each input port come from?',
						answer: 'From the routing processor',
						wrong: ['From the first packet', 'From the switching fabric', 'From the DNS server'],
						why: 'The processor takes part in the routing protocols and distributes the result.'
					},
					{
						text: 'At the same time, two packets arrive at different inputs of a crossbar and want to leave through different outputs. What happens?',
						answer: 'Both can be transferred at once',
						wrong: [
							'One of them has to wait for the bus',
							'One of them is dropped',
							'Both have to pass through the processor'
						],
						why: 'Only packets for the same output get in each other’s way.'
					}
				],
				hard: [
					{
						text: 'All lines of a router are equally fast, and its fabric is faster than all of them together. Can packets still get lost?',
						answer: 'Yes, if many inputs send to one output',
						wrong: [
							'No, every packet finds a free output in time',
							'Yes, but only if the table has no entry',
							'No, the input ports slow down the senders'
						],
						why: 'The output can only send as fast as its line. The rest has to wait in the buffer, which overflows at some point.'
					},
					{
						text: 'Why are very large buffers in routers not simply better?',
						answer: 'Packets may wait for too long',
						wrong: [
							'Packets change their content in large buffers',
							'Routers can only address small buffers',
							'The checksum of old packets expires'
						],
						why: 'Senders also notice congestion much later, because nothing gets lost. This is known as bufferbloat.'
					},
					{
						text: 'Which tasks need scheduling at the output of a router?',
						correct: [
							'Sending urgent packets before others',
							'Sharing the line fairly between flows'
						],
						wrong: [
							'Finding the output that fits the address',
							'Finding the shortest path to the destination'
						],
						why: 'Scheduling decides which of the waiting packets is next. The simplest rule is first in, first out (FIFO).'
					},
					{
						text: 'The first packet in an input queue has to wait, as its output is busy. What happens to the packet behind it, whose output is free?',
						answer: 'It has to wait as well',
						wrong: [
							'It overtakes the first packet',
							'It is dropped at once',
							'It uses the output of the first one'
						],
						why: 'This is called head-of-line blocking (HOL-Blockierung). It happens if every input only has a single queue.'
					}
				]
			},
			service: {
				easy: [
					{
						text: 'What does “best effort” mean for IP?',
						answer: 'It tries, but guarantees nothing',
						wrong: [
							'It always chooses the best of all paths',
							'It repeats packets until they arrive',
							'It reserves the best line for each user'
						],
						why: 'Packets can get lost, be late or arrive in another order. Higher layers have to deal with it.'
					},
					{
						text: 'Between which points does the network layer transport data?',
						answer: 'From host to host',
						wrong: ['From process to process', 'From wire to wire', 'From browser to web page'],
						why: 'Processes are the job of the transport layer, and single lines that of the link layer.'
					},
					{
						text: 'Which statements fit a datagram network such as the Internet?',
						correct: [
							'Every packet contains the full destination address',
							'Packets of one transfer can take different paths'
						],
						wrong: [
							'The path is set up before the first packet',
							'Routers store the state of every connection'
						],
						why: 'It is connectionless (verbindungslos): routers treat every packet on its own.'
					}
				],
				medium: [
					{
						text: 'How does a router in a virtual circuit network find the next hop?',
						answer: 'By the tag of the connection in the packet',
						wrong: [
							'By the longest prefix that fits the destination',
							'By asking a name server for the next router',
							'By trying all outputs one after the other'
						],
						why: 'In a virtual circuit (virtuelle Verbindung), the path is fixed during setup. ATM worked like this.'
					},
					{
						text: 'What does the Internet guarantee for packets that it transports?',
						answer: 'None of these',
						wrong: ['A minimum bandwidth', 'The original order', 'A maximum delay'],
						why: 'The simple service is a reason for its success: almost any network can transport IP packets.'
					},
					{
						text: 'Why do phone calls over the Internet work well most of the time, without any guarantees?',
						correct: [
							'There is usually more bandwidth than needed',
							'Copies of many services are close to the users',
							'TCP traffic slows down when there is congestion'
						],
						wrong: ['Routers always send voice packets first', 'IP repeats lost voice packets'],
						why: 'Enough capacity replaces guarantees in practice.'
					}
				],
				hard: [
					{
						text: 'A router fails. What is the difference between datagrams and virtual circuits?',
						answer: 'Datagrams can take another path, circuits have to be set up again',
						wrong: [
							'Circuits can take another path, datagrams have to be registered again',
							'Both have to be set up again from the beginning',
							'Both continue without losing a single packet'
						],
						why: 'In a datagram network, no router knows about connections, so nothing is lost except for a few packets.'
					},
					{
						text: 'Which statements about quality of service (Dienstgüte) are true?',
						correct: [
							'A constant bit rate service suits phone calls',
							'Guarantees need resources that are reserved',
							'Intserv and Diffserv extend the service model of IP'
						],
						wrong: [
							'Best effort guarantees a low error rate',
							'A guaranteed order also means a guaranteed delay'
						],
						why: 'Intserv reserves resources for single flows. Diffserv only distinguishes classes of packets, which scales better.'
					},
					{
						text: 'Why is IP called the waist of the hourglass (Sanduhr-Modell)?',
						answer: 'All protocols above and below depend on it',
						wrong: [
							'It is the slowest layer, which holds up the others',
							'It has the shortest header of all protocols',
							'Time is measured with its time to live field'
						],
						why: 'New applications and new kinds of networks can be added independently, as both only have to fit to IP.'
					}
				]
			}
		})
	}
};
