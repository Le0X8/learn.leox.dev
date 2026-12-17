import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const protocols = ['RIP', 'OSPF', 'BGP'] as const;
const managing = ['CLI over SSH', 'SNMP', 'NETCONF'] as const;

type Kind = 'systems' | 'protocols' | 'policy' | 'sdn' | 'management';

export const internetRoutingQuiz: TrainerDefinition<Kind, never> = {
	slug: 'internet-routing',
	kinds: {
		systems: 'Autonomous systems',
		protocols: 'RIP, OSPF or BGP',
		policy: 'Routes as business',
		sdn: 'SDN and middleboxes',
		management: 'Network management'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'How they work',
		hard: 'Consequences and special cases'
	},
	targetSeconds: { systems: 25, protocols: 20, policy: 30, sdn: 25, management: 20 },
	generators: quizGenerators<Kind>({
		systems: {
			easy: [
				{
					text: 'What is an autonomous system (AS)?',
					answer: 'A group of networks under one administration',
					wrong: [
						'A router that works without electricity from outside',
						'A computer that chooses its own IP address',
						'A network without any connection to others'
					],
					why: 'Providers, large companies and universities each run their own AS and decide about the routing inside.'
				},
				{
					text: 'What is the job of a gateway router?',
					answer: 'It connects its AS to other ones',
					wrong: [
						'It assigns addresses to the hosts in its AS',
						'It translates names into addresses',
						'It checks every packet for malware'
					],
					why: 'It takes part in the routing inside its AS and also in the one between systems.'
				},
				{
					text: 'Why isn’t the whole Internet one large network with the same routing for everyone?',
					correct: [
						'Its size would overload tables and lines',
						'Every operator wants to control its own network'
					],
					wrong: [
						'IP addresses only work inside one country',
						'Routers of different brands can’t be connected'
					],
					why: 'Scale (Skalierbarkeit) and autonomy (Autonomie) are the two reasons for dividing it into autonomous systems.'
				}
			],
			medium: [
				{
					text: 'A packet travels from a home network to a server in another AS. Which kinds of routing determine its path?',
					answer: 'Intra-AS routing in each AS, inter-AS routing between them',
					wrong: [
						'Only intra-AS routing, since every router knows all others',
						'Only inter-AS routing, since both hosts are in different AS',
						'Inter-AS routing in each AS, intra-AS routing between them'
					],
					why: 'Inter-AS routing decides which systems are crossed. Inside each one, its own protocol finds the way to the right gateway.'
				},
				{
					text: 'Do all autonomous systems have to use the same routing protocol inside?',
					answer: 'No, each one can choose its own',
					wrong: [
						'Yes, otherwise packets would be lost',
						'Yes, it is part of the IP standard',
						'No, but neighbors have to agree on one'
					],
					why: 'Only the protocol between them has to be the same, which is BGP.'
				},
				{
					text: 'What do routers inside an AS learn from their gateway routers?',
					correct: [
						'Which networks can be reached outside',
						'Through which gateway they can be reached'
					],
					wrong: [
						'The link costs inside all other systems',
						'The addresses of all hosts in other systems'
					],
					why: 'What other systems look like inside stays hidden. This keeps the tables small.'
				}
			],
			hard: [
				{
					text: 'Two gateways of an AS offer equally good routes to a network. Which one does a router in this AS often choose?',
					answer: 'The one at the lowest cost',
					wrong: [
						'The one with the higher IP address',
						'The one that is the furthest away',
						'Both, by sending every packet twice'
					],
					why: 'This is called hot potato routing: the packet leaves the own network as soon as possible, even if its path gets longer in total.'
				},
				{
					text: 'A provider changes the costs of its internal links. What follows for routers in other autonomous systems?',
					answer: 'They usually notice nothing of it',
					wrong: [
						'They run Dijkstra’s algorithm again',
						'They lose their routes to this provider',
						'They have to copy the new costs'
					],
					why: 'This is the advantage of the hierarchy: changes stay local as long as the reachable networks remain the same.'
				},
				{
					text: 'Which statements about routing in the Internet are true?',
					correct: [
						'Aggregated prefixes keep the tables small',
						'The path with the fewest routers isn’t always chosen',
						'A wrong announcement by one AS can affect others'
					],
					wrong: [
						'Every router knows the whole topology',
						'A central server approves every new route'
					],
					why: 'Now and then, whole services disappear because another AS announces their addresses by mistake.'
				}
			]
		},
		protocols: {
			easy: [
				...classify('Which protocol is it?', protocols, [
					{
						text: 'It connects autonomous systems with each other.',
						answer: 'BGP',
						why: 'The Border Gateway Protocol is the de facto standard between systems. The other two work inside one.'
					},
					{
						text: 'Every router knows the whole topology and runs Dijkstra’s algorithm.',
						answer: 'OSPF',
						why: 'Open Shortest Path First is a link state protocol.'
					},
					{
						text: 'It is a classic with distance vectors, for small networks.',
						answer: 'RIP',
						why: 'The Routing Information Protocol is rarely used today.'
					}
				]),
				{
					text: 'Which of these protocols are used inside an autonomous system?',
					correct: ['RIP', 'OSPF', 'EIGRP'],
					wrong: ['BGP between two providers', 'DNS'],
					why: 'RIP and EIGRP use distance vectors, OSPF uses link states.'
				}
			],
			medium: [
				...classify('Which protocol is it?', protocols, [
					{
						text: 'Routers send their distances to their neighbors every 30 seconds.',
						answer: 'RIP',
						why: 'They do so even if nothing has changed.'
					},
					{
						text: 'Its messages contain the whole list of systems on the way.',
						answer: 'BGP',
						why: 'It is a path vector protocol (Pfadvektor). A system that finds itself in the list rejects the route, which prevents loops.'
					},
					{
						text: 'A large network can be divided into areas that are connected by a backbone.',
						answer: 'OSPF',
						why: 'Link states are only distributed within an area. Border routers summarize them for the others.'
					}
				]),
				{
					text: 'Which features does OSPF have?',
					correct: [
						'Messages between routers can be authenticated',
						'Traffic can be spread over paths with equal costs'
					],
					wrong: [
						'It only knows the distances of its neighbors',
						'It chooses routes by contracts between providers'
					],
					why: 'Costs can also differ by the kind of traffic. Contracts are the business of BGP.'
				}
			],
			hard: [
				{
					text: 'Why isn’t OSPF used between autonomous systems?',
					answer: 'Every system would have to reveal its costs',
					wrong: [
						'It only supports networks with up to 15 routers',
						'It can’t handle addresses with a prefix',
						'It needs the same provider for all routers'
					],
					why: 'Besides, the whole Internet is too large for it, and costs of different operators can’t be compared.'
				},
				{
					text: 'An area border router (ABR) in OSPF connects an area to the backbone. What does it do?',
					answer: 'It announces summarized distances of its area',
					wrong: [
						'It sends all link states of its area to everyone',
						'It exchanges routes with other providers',
						'It chooses the costs of all links'
					],
					why: 'Routers elsewhere only need to know how far away a network is, not every link on the way.'
				},
				{
					text: 'A route is withdrawn (withdrawal) in BGP. What does this mean?',
					correct: [
						'The neighbor no longer offers a path to this network',
						'Other systems may have to find another path'
					],
					wrong: ['The network has changed its IP addresses', 'The neighbor has left the Internet'],
					why: 'BGP routers only send changes: new routes (advertisements) and those that are gone (withdrawals).'
				},
				{
					text: 'What do a distance vector protocol and BGP have in common?',
					answer: 'Routers learn routes from their neighbors',
					wrong: [
						'Routers get the complete map of the network',
						'Routers always choose the path with the lowest delay',
						'Routers never have to send anything after the start'
					],
					why: 'BGP adds the path to it and lets every system choose by its own rules.'
				}
			]
		},
		policy: {
			easy: [
				{
					text: 'What mainly decides which route an AS chooses with BGP?',
					answer: 'Its own rules and contracts',
					wrong: [
						'The shortest distance in kilometers',
						'The lowest number of routers',
						'A list published by the IETF'
					],
					why: 'This is called policy routing. The length of the path only matters among routes that are equally welcome.'
				},
				{
					text: 'What does an AS say by announcing a route to a neighbor?',
					answer: '“I can deliver to this network”',
					wrong: [
						'“Please send nothing to this network”',
						'“I want to send packets to you”',
						'“This network belongs to you now”'
					],
					why: 'If it doesn’t want to carry this traffic, it simply doesn’t announce the route.'
				},
				{
					text: 'How can two autonomous systems be related in business?',
					correct: [
						'One pays the other for access to the Internet',
						'Both exchange their traffic without payment'
					],
					wrong: ['One owns the IP addresses of the other', 'Both have to use the same routers'],
					why: 'The first is a customer and its provider, the second is called peering.'
				}
			],
			medium: [
				{
					text: 'A company is connected to two providers, K and L. How does it make sure that it carries no traffic between them?',
					answer: 'It tells neither about routes to the other one',
					wrong: [
						'It blocks all packets that come from other companies',
						'It announces the routes to L with a higher price',
						'It uses the same IP addresses as both providers'
					],
					why: 'It only announces its own networks. Then neither K nor L knows that there is a path through the company.'
				},
				{
					text: 'A provider can reach a network through a customer or through a provider that it pays. What does it usually prefer?',
					answer: 'The customer, as this route earns money',
					wrong: [
						'The other provider, as this route costs more',
						'The one with the larger AS number',
						'Both, with every second packet'
					],
					why: 'Customers pay for the traffic they get, while the provider above has to be paid.'
				},
				{
					text: 'To whom does a provider usually announce the networks of its paying customers?',
					correct: ['To its other customers', 'To its peers', 'To its own provider'],
					wrong: ['Only to networks in the same country'],
					why: 'The customers pay for being reachable from everywhere.'
				}
			],
			hard: [
				{
					text: 'Two providers of the same size have peering. Provider P learns a route from its peer Q. To whom does P announce it?',
					answer: 'Only to its own customers',
					wrong: ['To all of its neighbors', 'Only to its other peers', 'Only to its own provider'],
					why: 'Otherwise, P would carry traffic between others for free. Only customers pay for this.'
				},
				{
					text: 'In the path of a route, a BGP router finds the number of its own AS. What does it do?',
					answer: 'It ignores the route, as it would be a loop',
					wrong: [
						'It prefers the route, as it is the shortest',
						'It removes its number and passes the route on',
						'It closes the connection to the neighbor'
					],
					why: 'The whole path is in the message for this reason. Distance vectors can’t recognize loops so easily.'
				},
				{
					text: 'A packet takes a long detour through another country, although there is a direct line. Which reasons are plausible?',
					correct: [
						'The two systems have no contract for the direct line',
						'The route with the detour is cheaper for the sender’s AS'
					],
					wrong: [
						'BGP always prefers the path with the most systems',
						'IP packets have to cross a Tier 1 provider'
					],
					why: 'BGP knows nothing about delays or distances. What counts is whether somebody is willing to carry the traffic.'
				}
			]
		},
		sdn: {
			easy: [
				{
					text: 'What does SDN stand for?',
					answer: 'Software defined networking',
					wrong: ['Secure domain name', 'Shared data network', 'Standard distance notation'],
					why: 'Programs on a controller determine how packets are forwarded, instead of fixed functions in each device.'
				},
				{
					text: 'What is OpenFlow used for?',
					answer: 'A controller tells switches which rules to use',
					wrong: [
						'Hosts ask for an IP address with it',
						'Browsers load several files at once with it',
						'Providers exchange their prices with it'
					],
					why: 'It is the interface between control plane and data plane.'
				},
				{
					text: 'Which of these are middleboxes?',
					correct: ['A firewall', 'A load balancer (Lastverteiler)', 'A NAT router'],
					wrong: ['A web browser', 'An Ethernet cable'],
					why: 'They sit on the way between two hosts and do more than just forwarding packets.'
				}
			],
			medium: [
				{
					text: 'What does an entry in an OpenFlow flow table consist of?',
					correct: ['A pattern for header fields', 'An action', 'Counters for packets and bytes'],
					wrong: ['The private key of the sender', 'The complete path to the destination'],
					why: 'Match, action and stats. The counters are useful for monitoring.'
				},
				{
					text: 'A packet arrives at an OpenFlow switch, and a new kind of traffic has to be decided centrally. Which action fits?',
					answer: 'Send it to the controller in a message',
					wrong: [
						'Send it back to the host that created it',
						'Send it to the DNS server of the network',
						'Keep it until a rule is added by hand'
					],
					why: 'The controller can then install a rule, so that the following packets no longer need it.'
				},
				{
					text: 'What is a benefit of SDN over classic routers?',
					answer: 'New functions are programs, not new devices',
					wrong: [
						'Packets travel faster than light in fiber',
						'No more cables are needed between routers',
						'Errors in programs are no longer possible'
					],
					why: 'Classic routers combine hardware and closed software of one vendor. With SDN, both can be replaced independently.'
				}
			],
			hard: [
				{
					text: 'An SDN controller is called logically centralized. What does that mean in practice?',
					answer: 'It looks like one, but usually runs on several servers',
					wrong: [
						'It is in the geographic center of the network',
						'It is a single computer without any replacement',
						'It runs in every switch independently of the others'
					],
					why: 'Otherwise, the whole network would depend on one machine. The servers have to agree on a common state.'
				},
				{
					text: 'What is between the switches and the control programs in an SDN controller?',
					correct: [
						'A layer that talks to the devices, such as with OpenFlow',
						'The state of the whole network: links, hosts, switches',
						'An interface with abstractions for the programs'
					],
					wrong: ['A copy of every packet that was forwarded', 'The forwarding hardware itself'],
					why: 'Routing, access control and load balancing are programs on top of it. They see the network as a graph.'
				},
				{
					text: 'Which of these are difficult problems of SDN?',
					correct: [
						'Keeping the controller secure and available',
						'Scaling to networks of many operators'
					],
					wrong: [
						'Forwarding packets by their destination address',
						'Changing the rules of a switch remotely'
					],
					why: 'Whoever takes over the controller controls the network. Between operators, nobody wants to give control to someone else.'
				}
			]
		},
		management: {
			easy: [
				{
					text: 'What is network management (Netzwerkmanagement) for?',
					correct: [
						'Monitoring devices and lines',
						'Configuring devices',
						'Finding the causes of faults'
					],
					wrong: ['Writing web pages', 'Assigning domain names to companies'],
					why: 'Thousands of components have to work together, as in any large technical system.'
				},
				{
					text: 'What is the job of an agent on a managed device?',
					answer: 'It reports data and obeys the manager',
					wrong: [
						'It forwards packets faster than the hardware',
						'It sells unused bandwidth to other networks',
						'It replaces the operating system of the device'
					],
					why: 'The managing server talks to the agents on all devices.'
				},
				{
					text: 'What does SNMP stand for?',
					answer: 'Simple Network Management Protocol',
					wrong: [
						'Secure Network Messaging Protocol',
						'Standard Name Mapping Protocol',
						'Shared Node Memory Protocol'
					],
					why: 'It reads and sets values on devices, usually over UDP.'
				}
			],
			medium: [
				{
					text: 'What is the MIB in SNMP?',
					answer: 'The collection of managed values',
					wrong: [
						'The password of the managing server',
						'The list of all blocked addresses',
						'The program that draws the diagrams'
					],
					why: 'The Management Information Base contains, for example, how many packets were received or dropped.'
				},
				{
					text: 'A switch reports on its own that one of its power supplies has failed. Which SNMP message is it?',
					answer: 'Trap',
					wrong: ['GetRequest', 'SetRequest', 'Response'],
					why: 'All other messages belong to a request of the manager. A trap is sent without being asked.'
				},
				{
					text: 'Which SNMP messages are sent by the manager?',
					correct: ['GetRequest', 'GetBulkRequest', 'SetRequest'],
					wrong: ['Trap', 'Response'],
					why: 'Get asks for values, set changes them. The agent answers with a response.'
				}
			],
			hard: [
				...classify('Which approach fits best?', managing, [
					{
						text: 'An administrator types commands into a single router to look for a fault.',
						answer: 'CLI over SSH',
						why: 'This is direct, but doesn’t scale to hundreds of devices.'
					},
					{
						text: 'The same new configuration should be applied to many devices, described by a YANG model.',
						answer: 'NETCONF',
						why: 'YANG describes the data, and NETCONF transfers whole configurations, which can also be checked and undone.'
					},
					{
						text: 'A server reads the counters of all switches every minute to draw diagrams.',
						answer: 'SNMP',
						why: 'Reading single values regularly is the typical use. Configuration is rarely done with it.'
					}
				]),
				{
					text: 'A manager asks all devices every minute, and they also send traps. Why both?',
					correct: [
						'A trap reports a problem at once',
						'Asking also notices devices that have failed completely'
					],
					wrong: [
						'Traps contain the values of all counters',
						'Asking needs no bandwidth, unlike traps'
					],
					why: 'A dead device can’t send a trap anymore, and traps can get lost with UDP.'
				}
			]
		}
	})
};
