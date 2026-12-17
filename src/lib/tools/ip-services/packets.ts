import type { Difficulty } from '#lib/trainer/exercise.js';
import { classify, type QuestionSource } from '#lib/trainer/quiz.js';

const ways = ['Dual stack', 'Tunneling'] as const;

/** Header of IPv6 and how it works together with IPv4. */
export const transition: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		...classify('Dual stack or tunneling?', ways, [
			{
				text: 'A host has both an IPv4 and an IPv6 address.',
				answer: 'Dual stack',
				why: 'It runs both protocols side by side and chooses one for each connection.'
			},
			{
				text: 'A router puts an IPv6 packet into an IPv4 packet.',
				answer: 'Tunneling',
				why: 'The IPv4 network in between treats it like any other data.'
			}
		]),
		{
			text: 'Which statements about the header of IPv6 are true?',
			correct: ['It always has the same length', 'Its addresses are four times as long as in IPv4'],
			wrong: ['It is half as long as in IPv4', 'It contains the port numbers'],
			why: 'It has 40 bytes, twice as many as the usual IPv4 header, but fewer fields.'
		}
	],
	medium: [
		{
			text: 'Which field of IPv6 corresponds to the TTL of IPv4?',
			answer: 'Hop limit',
			wrong: ['Flow label', 'Traffic class', 'Next header'],
			why: 'Every router lowers it by 1. The new name fits better, as it was never really a time.'
		},
		{
			text: 'What does the field “next header” of IPv6 say?',
			answer: 'What kind of data or header follows',
			wrong: [
				'The address of the next router',
				'The length of the following packet',
				'The time at which the next packet follows'
			],
			why: 'It corresponds to the protocol field of IPv4. Extension headers (Zusatzheader) are used for rare functions.'
		},
		{
			text: 'Why can routers process IPv6 packets faster?',
			correct: [
				'There is no checksum to update',
				'They never fragment packets',
				'The header has a fixed length'
			],
			wrong: ['The addresses are shorter', 'They don’t have to look up the destination'],
			why: 'If a packet is too large, the router drops it and tells the sender, who has to send smaller ones.'
		}
	],
	hard: [
		{
			text: 'An IPv6 packet goes through an IPv4 tunnel between two routers. What is the destination of the outer packet?',
			answer: 'The IPv4 address of the router at the end of the tunnel',
			wrong: [
				'The IPv6 address of the host at the end of the path',
				'The IPv4 address of the host at the end of the path',
				'The IPv6 address of the router at the end of the tunnel'
			],
			why: 'It unpacks the IPv6 packet, which has stayed the same, and forwards it as usual.'
		},
		{
			text: 'Which problem can a tunnel cause for large packets?',
			answer: 'They exceed the MTU with another header',
			wrong: [
				'The tunnel only transports packets without data',
				'The additional header replaces part of the data',
				'The TTL is too small for large packets'
			],
			why: 'An IPv4 header takes at least 20 bytes. So hosts have to send smaller packets, or the outer packet is fragmented.'
		},
		{
			text: 'A router translates an IPv6 packet into an IPv4 packet instead of putting it into one. Which statements are true?',
			correct: [
				'Fields such as the flow label get lost',
				'Back in an IPv6 network, the original can’t be restored completely'
			],
			wrong: [
				'The packet gets larger than with a tunnel',
				'All fields have an exact counterpart in IPv4'
			],
			why: 'A tunnel avoids this, as it transports the whole packet unchanged.'
		}
	]
};

/** ICMP and fields of the IPv4 header. */
export const icmp: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		{
			text: 'What is ICMP for?',
			answer: 'Reporting errors and testing paths',
			wrong: [
				'Encrypting packets between routers',
				'Assigning addresses to new hosts',
				'Transferring files between servers'
			],
			why: 'The Internet Control Message Protocol is used by hosts and routers, for example if a destination can’t be reached.'
		},
		{
			text: 'Which programs use ICMP messages?',
			correct: ['`ping`', '`traceroute`'],
			wrong: ['`ssh`', '`nslookup`'],
			why: '`ping` sends echo requests. `traceroute` waits for error messages from the routers on the way.'
		},
		{
			text: 'Which field of the IPv4 header keeps packets from circling forever?',
			answer: 'Time to live (TTL)',
			wrong: ['Header checksum', 'Identification', 'Total length'],
			why: 'Every router lowers it by 1, and at 0, the packet is dropped.'
		}
	],
	medium: [
		{
			text: 'How do ICMP messages travel through the network?',
			answer: 'As data in IP packets',
			wrong: ['As data in TCP segments', 'As data in UDP datagrams', 'On separate lines'],
			why: 'So ICMP is above IP, although it belongs to the network layer. It needs no ports.'
		},
		{
			text: 'What does the protocol field in the IPv4 header say?',
			answer: 'Which protocol gets the data',
			wrong: [
				'Whether the packet uses IPv4 or IPv6',
				'Which application has created the data',
				'Which routing protocol the routers use'
			],
			why: 'It connects network and transport layer, just as the port connects transport layer and application.'
		},
		{
			text: 'In which cases does a router usually send an ICMP message to the sender of a packet?',
			correct: ['The TTL has reached 0', 'There is no route to the destination'],
			wrong: ['The packet was forwarded successfully', 'The TCP checksum is wrong'],
			why: 'Success isn’t reported. Routers don’t check TCP, as it is part of the data for them.'
		}
	],
	hard: [
		{
			text: 'An ICMP error message contains the beginning of the packet that caused it. Why?',
			answer: 'The sender learns which connection it was',
			wrong: [
				'The sender can continue the packet from there',
				'The next router can repair the packet',
				'The receiver can check the route with it'
			],
			why: 'The first 8 bytes behind the IP header contain the ports of TCP or UDP.'
		},
		{
			text: 'An ICMP error message itself can’t be delivered. Why is no error message sent about it?',
			answer: 'Messages about messages could go on forever',
			wrong: [
				'ICMP messages are never lost',
				'ICMP messages have no sender address',
				'The router has already turned itself off'
			],
			why: 'Such chains would add to the load when a network already has problems.'
		},
		{
			text: 'Which fields of an IPv4 header does a router change when it forwards a packet without NAT or fragmentation?',
			correct: ['Time to live', 'Header checksum'],
			wrong: ['Source address', 'Destination address', 'Total length'],
			why: 'The checksum covers the TTL, so it has to be adjusted each time. Everything else stays the same.'
		},
		(rng) => {
			const start = rng() < 0.5 ? 64 : 128;
			const routers = 4 + Math.floor(rng() * 16);
			return {
				text: `A host usually sends packets with a TTL of 64 or 128. One arrives with a TTL of ${start - routers}. How many routers has it probably passed?`,
				answer: String(routers),
				wrong: [String(start - routers), String(routers + 64), String(routers * 2)],
				why: `It is below ${start}, and ${start} − ${start - routers} = ${routers}. A path with more than 64 routers is unusual.`
			};
		}
	]
};
