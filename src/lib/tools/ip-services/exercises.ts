import { int, pick, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';
import { notation } from './ipv6';
import { icmp, transition } from './packets';

const messages = ['Discover', 'Offer', 'Request', 'ACK'] as const;

type Kind = 'ipv6' | 'dhcp' | 'nat' | 'notation' | 'transition' | 'icmp';

export const ipServicesQuiz: TrainerDefinition<Kind, never> = {
	slug: 'ip-services',
	kinds: {
		ipv6: 'IPv6',
		dhcp: 'DHCP',
		nat: 'NAT',
		notation: 'Write IPv6 addresses',
		transition: 'IPv6 header and tunnels',
		icmp: 'ICMP and the IPv4 header'
	},
	difficulties: {
		easy: 'What it is for',
		medium: 'How it works',
		hard: 'Details and side effects'
	},
	targetSeconds: { ipv6: 20, dhcp: 20, nat: 25, notation: 40, transition: 25, icmp: 20 },
	generators: {
		notation,
		...quizGenerators<Exclude<Kind, 'notation'>>({
			transition,
			icmp,
			ipv6: {
				easy: [
					{
						text: 'What was the main reason to develop IPv6?',
						answer: 'IPv4 addresses are running out',
						wrong: [
							'IPv4 could not be encrypted',
							'IPv4 was limited to slow lines',
							'IPv4 only worked in Europe'
						],
						why: 'IPv4 has 2^32 addresses, which is less than one per person. IPv6 has 2^128.'
					},
					{
						text: 'Which statements about IPv6 addresses are true?',
						correct: [
							'They are 128 bits long',
							'They are written in hexadecimal',
							'One group of zeros can be shortened to `::`'
						],
						wrong: ['They are 64 bits long', 'They consist of four decimal numbers'],
						why: 'That is four times as long as an IPv4 address. The short form `::` may only appear once, or else its length would be unclear.'
					},
					{
						text: 'Which IPv6 address leads to your own computer, like `127.0.0.1` does in IPv4?',
						answer: '`::1`',
						wrong: ['`::`', '`fe80::1`', '`ff02::1`'],
						why: 'It consists of 127 zeros and a single one. `::` alone means “no address”.'
					}
				],
				medium: [
					{
						text: 'How can IPv6 be introduced while parts of the Internet still use IPv4?',
						correct: [
							'Hosts use both protocols side by side',
							'IPv6 packets travel inside IPv4 packets'
						],
						wrong: [
							'Routers shorten IPv6 addresses to 32 bits',
							'IPv4 routers ignore the longer header and forward the packets',
							'All hosts switch to IPv6 on the same day'
						],
						why: 'The first is called dual stack, the second tunneling. An IPv4 router can’t do anything with a pure IPv6 packet.'
					},
					{
						text: 'Two IPv6 networks are connected only by an IPv4 network. How can they still exchange packets?',
						answer: 'By putting IPv6 packets into IPv4 packets',
						wrong: [
							'By shortening the addresses to 32 bits',
							'By sending them as a broadcast',
							'By removing the IPv6 header on the way'
						],
						why: 'This is called tunneling. For the routers in between, the IPv6 packet is ordinary data.'
					},
					(rng) => {
						const digit = () => int(rng, 2, 9);
						const [a, b, c] = [digit(), digit(), digit()];
						return {
							text: `What is the shortest form of \`2001:0db8:0000:0000:0000:00${a}${b}:0000:000${c}\`?`,
							answer: `\`2001:db8::${a}${b}:0:${c}\``,
							wrong: [
								`\`2001:db8::${a}${b}::${c}\``,
								`\`2001:db8:${a}${b}::${c}\``,
								`\`2001:db8:0:${a}${b}:0:${c}\``
							],
							why: 'Leading zeros in a group can be left out. `::` replaces the longest run of zero groups, but only once, or the length would be ambiguous.'
						};
					}
				],
				hard: [
					{
						text: 'What does IPv6 do without, compared to IPv4?',
						correct: [
							'The checksum in the IP header',
							'Fragmentation by routers',
							'Broadcast addresses'
						],
						wrong: ['A limit for the number of hops', 'The source address in the header'],
						why: 'This makes the work of routers easier. Multicast groups replace broadcast, and only the sender may fragment.'
					},
					{
						text: 'What does an address starting with `fe80:` tell you?',
						answer: 'It is only valid on the local link',
						wrong: [
							'It belongs to a multicast group',
							'It was assigned by a DHCP server',
							'It contains an IPv4 address'
						],
						why: 'These are link-local addresses. Every interface creates one for itself, and routers don’t forward them.'
					},
					{
						text: 'How does IPv6 reach all hosts in a network without broadcast?',
						answer: 'With a multicast group that every host belongs to',
						wrong: [
							'With one unicast packet for every possible address',
							'With an IPv4 broadcast that contains the packet',
							'With a list of hosts stored on the router'
						],
						why: 'The group `ff02::1` contains all nodes on the link. There are no broadcast addresses in IPv6.'
					}
				]
			},
			dhcp: {
				easy: [
					{
						text: 'What is DHCP for?',
						answer: 'Configuring hosts in a network automatically',
						wrong: [
							'Translating names into IP addresses',
							'Finding the shortest path to a distant host',
							'Encrypting traffic in a local network'
						],
						why: 'New devices get an IP address without anyone typing it in.'
					},
					{
						text: 'What does a host usually get from a DHCP server?',
						correct: [
							'An IP address',
							'A subnet mask',
							'The address of a DNS server',
							'A default gateway'
						],
						wrong: ['A MAC address', 'A name for its user'],
						why: 'This is everything it needs to reach the Internet. The MAC address already belongs to its network card.'
					},
					...classify('Which DHCP message is this?', messages, [
						{
							text: 'A new host asks whether there is a DHCP server.',
							answer: 'Discover',
							why: 'This is the first message.'
						},
						{
							text: 'A server suggests an address.',
							answer: 'Offer',
							why: 'This is the second message. Several servers may send one.'
						}
					])
				],
				medium: [
					{
						text: 'In which order are the DHCP messages sent?',
						answer: 'Discover, offer, request, ACK',
						wrong: [
							'Request, offer, discover, ACK',
							'Discover, request, offer, ACK',
							'Offer, discover, ACK, request'
						],
						why: 'A common mnemonic is DORA.'
					},
					{
						text: 'Which of these DHCP messages come from the server?',
						correct: ['Offer', 'ACK'],
						wrong: ['Discover', 'Request'],
						why: 'Client and server take turns: discover, offer, request, ACK. The client starts.'
					},
					...classify('Which DHCP message is this?', messages, [
						{
							text: 'The host accepts one of the suggested addresses.',
							answer: 'Request',
							why: 'It also tells the other servers that their offers are not needed.'
						},
						{
							text: 'The server confirms that the host may use the address.',
							answer: 'ACK',
							why: 'Only from this moment on, the host may use it.'
						}
					])
				],
				hard: [
					{
						text: 'Two DHCP servers make an offer. How do both learn which one was chosen?',
						answer: 'The request is a broadcast as well',
						wrong: [
							'The servers ask each other',
							'The host sends a separate refusal',
							'The router informs both of them'
						],
						why: 'The request names the chosen server. The other one can give its address to somebody else.'
					},
					{
						text: 'Why are addresses only leased (geliehen) for a certain time?',
						answer: 'So that addresses of departed devices become free again',
						wrong: [
							'So that each host gets a new address for every connection',
							'So that the server can switch between IPv4 and IPv6',
							'So that the addresses never appear in routing tables'
						],
						why: 'Devices often disappear without saying goodbye. Those that stay simply renew their lease in time.'
					},
					{
						text: 'A laptop gets a wrong default gateway by DHCP, everything else is right. What still works?',
						correct: ['Printing on a printer in the same subnet', 'Pinging its own address'],
						wrong: [
							'Opening websites on the Internet',
							'Pinging a server in another subnet',
							'Asking a DNS server outside of the subnet'
						],
						why: 'The gateway is needed for every destination outside of the own subnet, and only for those.'
					}
				]
			},
			nat: {
				easy: [
					{
						text: 'What does NAT achieve for a home network?',
						answer: 'Many devices share one public address',
						wrong: [
							'Every device gets a public address',
							'All traffic to the outside is encrypted',
							'Names are translated into addresses'
						],
						why: 'NAT stands for network address translation. It helps against the shortage of IPv4 addresses.'
					},
					{
						text: 'Which of these addresses are private, so they need NAT to reach the Internet?',
						correct: ['`10.8.77.3`', '`172.20.5.9`', '`192.168.61.4`'],
						wrong: ['`11.8.77.3`', '`193.168.61.4`'],
						why: 'The private ranges are `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Every home may use them, so they are not routed on the Internet.'
					},
					{
						text: 'Which device usually performs NAT at home?',
						answer: 'The router',
						wrong: ['The switch', 'The DNS server', 'Each computer itself'],
						why: 'It sits between the private network and the Internet and has an address on both sides.'
					}
				],
				medium: [
					{
						text: 'What does a NAT router usually change in an outgoing packet?',
						correct: ['The source address', 'The source port'],
						wrong: ['The destination address', 'The destination port', 'The payload'],
						why: 'To the outside, the packet seems to come from the router itself. In replies, the router changes the destination back.'
					},
					{
						text: 'How does a NAT router know which device a reply is for?',
						answer: 'It looks up the destination port in its table',
						wrong: [
							'It asks all devices in the network with a broadcast',
							'It reads the name in the payload',
							'It sends the reply to all devices'
						],
						why: 'For every outgoing connection, it stored which internal address and port belong to which external port.'
					},
					(rng) => {
						const inside = `192.168.${int(rng, 2, 90)}.${int(rng, 10, 99)}`;
						const port = int(rng, 50000, 59999);
						const outside = int(rng, 20000, 29999);
						const server = pick(rng, ['198.51.100.20', '198.51.100.77']);
						return {
							text: 'The NAT table contains this entry. A server replies to this connection. What is the destination of the packet when it leaves the server?',
							code: `inside  ${inside}:${port}\noutside 203.0.113.9:${outside}\nserver  ${server}:443`,
							answer: `\`203.0.113.9:${outside}\``,
							wrong: [`\`${inside}:${port}\``, `\`203.0.113.9:${port}\``, `\`${server}:443\``],
							why: 'The server only knows the public side. The router then rewrites the destination to the inside address and port.'
						};
					}
				],
				hard: [
					{
						text: 'Why can’t someone on the Internet simply connect to a web server behind NAT?',
						answer: 'The router has no table entry for it',
						wrong: [
							'Web servers refuse NAT connections',
							'The packet is too large for NAT',
							'NAT only forwards UDP datagrams'
						],
						why: 'Entries are created by outgoing packets. A port forwarding rule (Portweiterleitung) adds one by hand.'
					},
					{
						text: 'Two laptops behind the same NAT router use the same source port for the same server. What does the router do?',
						answer: 'It gives them different external ports',
						wrong: [
							'It blocks the second connection',
							'It merges them into one connection',
							'It gives them different external addresses'
						],
						why: 'Otherwise, it could not tell their replies apart.'
					},
					{
						text: 'Which drawbacks does NAT have?',
						correct: [
							'Hosts behind it can’t simply be reached from outside',
							'Routers have to change the transport layer header',
							'The router has to remember every connection'
						],
						wrong: [
							'Two devices can’t contact the same server',
							'Every device needs its own public address'
						],
						why: 'Routers should only deal with layers up to the network layer. Sharing one public address is the purpose of NAT, and different external ports keep the connections apart.'
					}
				]
			}
		})
	}
};
