import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { int } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const methods = ['FDM (frequency)', 'TDM (time)', 'CDM (code)', 'SDM (space)'] as const;
const [frequency, time, code, space] = methods;

const media = [
	'Twisted pair (verdrillte Adernpaare)',
	'Coaxial cable (Koaxialkabel)',
	'Optical fiber (Glasfaser)',
	'Radio (Funk)'
] as const;
const [twisted, coax, fiber, radio] = media;

type Kind = 'access' | 'multiplexing' | 'providers' | 'threats' | 'history';

export const internetStructureQuiz: TrainerDefinition<Kind, never> = {
	slug: 'internet-structure',
	kinds: {
		access: 'Access networks and media',
		multiplexing: 'Share a line',
		providers: 'Network of networks',
		threats: 'Security in the Internet',
		history: 'History of the Internet'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'Apply them to examples',
		hard: 'Details and comparisons'
	},
	targetSeconds: { access: 20, multiplexing: 20, providers: 25, threats: 20, history: 20 },
	generators: quizGenerators<Kind>({
		access: {
			easy: [
				...classify('Which medium is it?', media, [
					{
						text: 'Light travels through a thin strand.',
						answer: fiber,
						why: 'It allows very high rates over long distances and isn’t disturbed by electric fields.'
					},
					{
						text: 'Two copper wires are wound around each other.',
						answer: twisted,
						why: 'Twisting them reduces disturbances. Ethernet cables contain four such pairs.'
					}
				]),
				{
					text: 'Which parts of the Internet belong to its edge (Peripherie)?',
					correct: ['A smartphone', 'A web server'],
					wrong: ['A router of a large provider', 'A cable across the ocean'],
					why: 'End systems (hosts) run the applications. Routers and lines between networks form the core (Kernnetz).'
				}
			],
			medium: [
				{
					text: 'Which line does DSL use between a home and the provider?',
					answer: 'The telephone line',
					wrong: ['The TV cable', 'The power line', 'A separate fiber'],
					why: 'It ends at a DSLAM, which separates telephone and data. Fiber often ends somewhere close by.'
				},
				{
					text: 'What is an important difference between DSL and Internet over the TV cable?',
					answer: 'The TV cable is shared with neighbors, a DSL line isn’t',
					wrong: [
						'A DSL line is shared with neighbors, the TV cable isn’t',
						'DSL only works in one direction, the TV cable in both',
						'DSL needs a satellite dish, the TV cable a telephone'
					],
					why: 'When many neighbors are active in the evening, each one gets less on the TV cable.'
				},
				{
					text: 'Which devices are often combined in one box at home?',
					correct: ['Modem', 'Router with NAT', 'Wi-Fi access point'],
					wrong: ['DSLAM', 'Root DNS server'],
					why: 'The box usually also contains a firewall and an Ethernet switch. The DSLAM belongs to the provider.'
				}
			],
			hard: [
				...classify('Which medium fits best?', media, [
					{
						text: 'A data center connects two halls with several hundred Gbit/s.',
						answer: fiber,
						why: 'Copper only reaches such rates over a few meters.'
					},
					{
						text: 'A cable for TV, in which a wire is surrounded by a shield as its second conductor.',
						answer: coax,
						why: 'Both conductors have the same axis, which gives it its name.'
					},
					{
						text: 'The medium is always shared, and walls weaken the signal.',
						answer: radio,
						why: 'Everyone nearby can receive it, so access has to be coordinated and data encrypted.'
					}
				]),
				{
					text: 'Which statements about wireless access are true?',
					correct: [
						'A cell of a mobile network covers more area than Wi-Fi',
						'Devices in a cell share its data rate'
					],
					wrong: [
						'Every device gets a wire to the base station',
						'Wi-Fi reaches several kilometers by default'
					],
					why: 'Wi-Fi covers a building, a mobile cell up to several kilometers.'
				}
			]
		},
		multiplexing: {
			easy: [
				...classify('Which kind of multiplexing is it?', methods, [
					{
						text: 'Each connection gets a frequency band of its own.',
						answer: frequency,
						why: 'All can send at the same time, but each one only in its own band.'
					},
					{
						text: 'Connections take turns in fixed time slots.',
						answer: time,
						why: 'During its slot, a connection can use the whole bandwidth.'
					},
					{
						text: 'Everyone sends at once in the same band, with different codes.',
						answer: code,
						why: 'The receiver filters out the signal that fits the code.'
					}
				]),
				{
					text: 'What is multiplexing good for?',
					correct: ['Several connections can share one line', 'Fewer lines have to be built'],
					wrong: ['Each connection gets faster than alone', 'Messages are encrypted'],
					why: 'A resource (Ressource) such as bandwidth is divided, so everyone gets a part of it.'
				}
			],
			medium: [
				...classify('Which kind of multiplexing is it like?', methods, [
					{
						text: 'Radio stations broadcast at 91.2, 98.7 and 102.5 MHz.',
						answer: frequency,
						why: 'Receivers are tuned to one of the bands.'
					},
					{
						text: 'Several cables lie next to each other in the same duct.',
						answer: space,
						why: 'The connections are separated in space. Antennas that send in certain directions do the same.'
					},
					{
						text: 'In a debate, each speaker has exactly two minutes, one after the other.',
						answer: time,
						why: 'If somebody has nothing to say, the time is wasted, as in fixed slots.'
					}
				]),
				{
					text: 'What distinguishes statistical multiplexing from TDM with fixed slots?',
					correct: [
						'Packets are sent in the order they arrive',
						'Capacity that one user doesn’t need helps the others'
					],
					wrong: ['Every user has a guaranteed rate', 'No queues are needed'],
					why: 'It is used in packet switching. If many send at once, packets have to wait.'
				}
			],
			hard: [
				(rng) => {
					const slots = int(rng, 4, 9);
					const share = int(rng, 2, 9) * 8;
					return {
						text: `A line with ${slots * share} kbit/s is divided into ${slots} equal time slots (TDM). Only one user is active. Which rate does this user get?`,
						answer: `${share} kbit/s`,
						wrong: [
							`${slots * share} kbit/s`,
							`${slots * share - share} kbit/s`,
							`${share / 2} kbit/s`
						],
						why: `${slots * share} / ${slots} = ${share}. The other slots are reserved and stay empty. With statistical multiplexing, the user would get the whole line.`
					};
				},
				(rng) => {
					const rate = int(rng, 2, 8) * 100;
					const users = int(rng, 12, 20);
					const line = rate * int(rng, 5, 9);
					return {
						text: `${users} users share a line with ${line} kbit/s. Each one is active for 10% of the time and then needs ${rate} kbit/s. How many of them can be served with circuit switching?`,
						answer: String(line / rate),
						wrong: [String(users), String(line / rate + 1), String((line / rate) * 10)],
						why: `Each one needs a reservation: ${line} / ${rate} = ${line / rate}. With packet switching, all ${users} can share the line, as it is unlikely that too many are active at once.`
					};
				},
				{
					text: 'Which statements about dividing a line with FDM and TDM are true?',
					correct: [
						'Unused parts can’t be used by others',
						'The rate of a connection is constant',
						'Both suit circuit switching'
					],
					wrong: ['The order of packets changes all the time'],
					why: 'The share is reserved until the connection ends, whether it is needed or not.'
				}
			]
		},
		providers: {
			easy: [
				{
					text: 'What is an ISP?',
					answer: 'A company that sells Internet access',
					wrong: [
						'A protocol that connects routers',
						'A cable that connects continents',
						'A computer that stores many web pages'
					],
					why: 'It stands for Internet service provider. There are small local ones and some that cover the whole world.'
				},
				{
					text: 'What happens at an Internet exchange point (IXP)?',
					answer: 'Many networks exchange their traffic directly',
					wrong: [
						'Domain names are translated into addresses',
						'Users exchange their files with each other',
						'Old IP addresses are replaced by new ones'
					],
					why: 'It saves detours and the costs of a larger provider. One of the largest is in Frankfurt.'
				},
				{
					text: 'Why is the Internet called a network of networks (Netz von Netzen)?',
					correct: [
						'It consists of many independent networks',
						'Common protocols connect the networks'
					],
					wrong: ['It belongs to a single provider', 'Every network uses the same hardware'],
					why: 'Each network has its own operator and technology. IP is what they have in common.'
				}
			],
			medium: [
				{
					text: 'What is a Tier 1 provider?',
					answer: 'One of the few that cover whole continents',
					wrong: [
						'One that only connects the homes of a single city',
						'One that was founded before all the others',
						'One that only rents servers to companies'
					],
					why: 'They are connected with each other and don’t have to pay anyone to reach the whole Internet.'
				},
				{
					text: 'Why do companies such as Google run their own worldwide network?',
					correct: [
						'Their data centers are connected directly',
						'They are closer to users and need other providers less'
					],
					wrong: [
						'Their services don’t use IP',
						'Other providers aren’t allowed to transport videos'
					],
					why: 'Such content provider networks are connected to many providers and exchange points.'
				},
				{
					text: 'What is a point of presence (PoP) of a provider?',
					answer: 'A place where others connect to it',
					wrong: [
						'The office where contracts are signed',
						'The only computer that knows all routes',
						'The socket in the wall of each customer'
					],
					why: 'It is a group of routers in one place, with lines to the backbone, to peers and to customers.'
				}
			],
			hard: [
				{
					text: 'Why aren’t all access networks simply connected with each other directly?',
					answer: 'The number of lines would grow quadratically',
					wrong: [
						'IP only allows two networks per router',
						'The signals of the lines would disturb each other',
						'Access networks have no routers'
					],
					why: 'With n networks, about n²/2 lines would be needed. Providers in between need far fewer.'
				},
				{
					text: 'What would be the disadvantages of a single worldwide provider for all networks?',
					correct: ['It could dictate prices', 'A failure would affect everyone'],
					wrong: [
						'Packets would need more than one address',
						'Networks could no longer reach each other'
					],
					why: 'Competition led to several large providers, which then had to connect to each other.'
				},
				{
					text: 'A packet travels from a home in Bremen to a small web server in Chile. Which way is typical?',
					answer: 'Access network, larger providers, access network',
					wrong: [
						'Directly from router to router in both homes',
						'Through a root DNS server to the web server',
						'Through every Tier 1 provider in turn'
					],
					why: 'It goes up the hierarchy as far as necessary and down again on the other side.'
				}
			]
		},
		threats: {
			easy: [
				{
					text: 'Why was security hardly considered in the first years of the Internet?',
					answer: 'Its users knew and trusted each other',
					wrong: [
						'Computers couldn’t be attacked back then',
						'Encryption was forbidden in all countries',
						'All data was public by law'
					],
					why: 'Many protocols were designed without protection, which had to be added later.'
				},
				{
					text: 'What is malware?',
					correct: ['A virus', 'A worm', 'A program that spies out passwords'],
					wrong: ['A slow router', 'A firewall'],
					why: 'It is software that is meant to cause damage.'
				},
				{
					text: 'What is a botnet?',
					answer: 'Many infected, remotely controlled computers',
					wrong: [
						'A network of robots in a factory',
						'A group of servers that answer DNS queries',
						'A program that tests a network for faults'
					],
					why: 'Their owners usually don’t notice anything. Botnets send spam or overload servers.'
				}
			],
			medium: [
				{
					text: 'Thousands of computers send requests to a shop until nobody can use it anymore. What is this called?',
					answer: 'Distributed denial of service (DDoS)',
					wrong: ['Man in the middle', 'IP spoofing', 'Packet sniffing'],
					why: 'The goal is to exhaust bandwidth or computing power. It doesn’t need access to the server itself.'
				},
				{
					text: 'Someone in an open Wi-Fi records the packets of others. What helps against this?',
					answer: 'Encryption',
					wrong: ['A longer cable', 'A checksum', 'A faster router'],
					why: 'On a shared medium, anybody can read along (Sniffing). Encrypted packets are useless to them.'
				},
				{
					text: 'What distinguishes a worm from a virus?',
					correct: [
						'A worm spreads on its own through the network',
						'A virus needs a host file that somebody opens'
					],
					wrong: ['A worm only attacks cables', 'A virus can’t cause any damage'],
					why: 'Worms use gaps in network services, so they can spread very fast.'
				}
			],
			hard: [
				{
					text: 'Why is it easy to send a packet with a wrong source address?',
					answer: 'Routers usually only look at the destination',
					wrong: [
						'Source addresses are encrypted by the routers',
						'Source addresses are only added by the receiver',
						'Routers replace the source address with their own'
					],
					why: 'This is called IP spoofing. Replies go to the forged address, which some attacks use on purpose.'
				},
				{
					text: 'On which layers can security be added?',
					correct: [
						'Application layer, such as encrypted e-mail',
						'Network layer, such as IPsec',
						'Link layer, such as WPA in a Wi-Fi'
					],
					wrong: ['On none, as protocols can’t be changed later'],
					why: 'TLS adds it above the transport layer. Each layer protects against other attackers.'
				},
				{
					text: 'WPA protects a Wi-Fi network. Why does a website still need TLS?',
					answer: 'WPA ends at the access point',
					wrong: [
						'WPA only encrypts the addresses',
						'TLS makes the Wi-Fi network faster',
						'Without TLS, WPA can’t be turned on'
					],
					why: 'Behind it, packets cross many other networks. TLS protects the whole way from browser to server.'
				}
			]
		},
		history: {
			easy: [
				{
					text: 'What was the predecessor of the Internet called?',
					answer: 'ARPANET',
					wrong: ['World Wide Web', 'Ethernet', 'DECNET'],
					why: 'It was built from the end of the 1960s on and was one of the first packet-switched networks.'
				},
				{
					text: 'What is the difference between the Internet and the World Wide Web?',
					answer: 'The web is only one of many applications on the Internet',
					wrong: [
						'The Internet is only one of many applications on the web',
						'The web is the older name of the Internet',
						'The web uses its own cables'
					],
					why: 'E-mail is much older than the web, for example, and works without it.'
				},
				{
					text: 'Which of these are older than the World Wide Web?',
					correct: ['E-mail', 'TCP/IP', 'Ethernet'],
					wrong: ['Smartphones', 'Software defined networking'],
					why: 'The web began around 1990. The others are from the 1970s and early 1980s.'
				}
			],
			medium: [
				{
					text: 'Which idea made it possible to connect very different networks in the 1970s?',
					answer: 'A common protocol above all of them',
					wrong: [
						'The same hardware in all networks',
						'A single company that runs all networks',
						'Telephone calls between the operators'
					],
					why: 'Vint Cerf and Bob Kahn described it in 1974. TCP and IP were developed from it.'
				},
				{
					text: 'In which order did these begin?',
					answer: 'ARPANET, TCP/IP and DNS, World Wide Web',
					wrong: [
						'World Wide Web, ARPANET, TCP/IP and DNS',
						'TCP/IP and DNS, World Wide Web, ARPANET',
						'ARPANET, World Wide Web, TCP/IP and DNS'
					],
					why: 'ARPANET at the end of the 1960s, TCP/IP and DNS around 1983, the web around 1990.'
				},
				{
					text: 'Why did the Internet grow so fast in the 1990s?',
					correct: ['Browsers with graphics made it easy to use', 'Commercial use became possible'],
					wrong: ['IPv6 replaced IPv4 completely', 'Every phone had mobile Internet'],
					why: 'Its open standards also allowed everyone to join. Mobile use became common much later.'
				}
			],
			hard: [
				{
					text: 'ALOHAnet connected islands by radio around 1970. What became of its idea?',
					answer: 'Random access, as in early Ethernet',
					wrong: [
						'Fixed time slots, as in telephone networks',
						'Names for computers, as in DNS',
						'Encrypted connections, as in TLS'
					],
					why: 'Everyone could simply send. If two messages collided, they were repeated after a random time.'
				},
				{
					text: 'Which developments belong to the time after 2005?',
					correct: [
						'More mobile than stationary devices in the Internet',
						'Large companies use cloud services',
						'Software defined networking becomes popular'
					],
					wrong: ['The first e-mail is sent'],
					why: 'E-mail has existed since the early 1970s.'
				},
				{
					text: 'In the 1970s, many manufacturers had networks of their own. Why did TCP/IP win in the end?',
					answer: 'It was open and worked with any hardware',
					wrong: [
						'It was the only one that used packets',
						'It guaranteed the delivery of all packets',
						'It was the only one with addresses'
					],
					why: 'Proprietary networks only connected the products of one company.'
				}
			]
		}
	})
};
