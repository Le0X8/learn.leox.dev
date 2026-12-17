import type { Difficulty } from '#lib/trainer/exercise.js';
import { classify, type QuestionSource } from '#lib/trainer/quiz.js';

const answers = ['Protected', 'Not protected'] as const;

/** Which parts of IP, UDP and TCP are included, and special cases. */
export const coverage: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		...classify('Does the checksum in the IPv4 header protect this?', answers, [
			{
				text: 'The destination address',
				answer: 'Protected',
				why: 'It covers all fields of the IP header.'
			},
			{
				text: 'The data behind the header',
				answer: 'Not protected',
				why: 'IP leaves this to the layer above, such as TCP.'
			}
		]),
		{
			text: 'What does the TCP checksum include?',
			correct: ['The TCP header', 'The data', 'The IP addresses'],
			wrong: ['The MAC addresses', 'The TTL of the IP packet'],
			why: 'The addresses are part of the pseudo header (Pseudo-Header), which isn’t sent itself. The TTL changes at every router, so it can’t be included.'
		}
	],
	medium: [
		{
			text: 'Why does the UDP checksum include the IP addresses?',
			answer: 'Datagrams that reach the wrong host are noticed',
			wrong: [
				'The receiver learns the address of the sender this way',
				'Routers can find the destination faster',
				'The IP header doesn’t contain a checksum'
			],
			why: 'Sender and receiver add a pseudo header with the addresses. At the wrong host, the sum doesn’t fit.'
		},
		{
			text: 'A segment has an odd number of bytes. How can words of 16 bits be added?',
			answer: 'A zero byte is added for the calculation',
			wrong: [
				'The last byte is left out of the calculation',
				'The last byte is added twice',
				'The sender has to send one byte more'
			],
			why: 'This padding (Auffüllen) is only used for the calculation and isn’t sent.'
		},
		{
			text: 'What is in the checksum field while the sender calculates the checksum?',
			answer: 'Zeros',
			wrong: ['Ones', 'The old checksum', 'A random number'],
			why: 'So the field doesn’t influence the sum. The result is written into it afterwards.'
		},
		{
			text: 'Which protocols use the Internet checksum?',
			correct: ['IPv4', 'UDP', 'TCP'],
			wrong: ['Ethernet', 'IPv6, for its header'],
			why: 'Ethernet uses a CRC. IPv6 has no checksum in its header, as the layers above and below already check.'
		}
	],
	hard: [
		{
			text: 'The checksum field of a UDP datagram over IPv4 contains only zeros. What does this mean?',
			answer: 'No checksum was calculated',
			wrong: [
				'The sum of all words is zero',
				'The datagram was damaged on the way',
				'The datagram contains no data'
			],
			why: 'The checksum is optional there. If the result happens to be 0, the sender writes 16 ones instead, which has the same value in ones’ complement (−0).'
		},
		{
			text: 'A router lowers the TTL of an IPv4 packet. What about the checksum of the header?',
			answer: 'It has to change, but a small adjustment is enough',
			wrong: [
				'It stays the same, as the TTL isn’t part of the checksum',
				'It has to be calculated by the sender again',
				'It is removed, as it is only needed once'
			],
			why: 'The sum only changes by the difference between the old and the new word. Adding this difference to the checksum is enough.'
		},
		{
			text: 'Why can the Internet checksum be calculated in several parts at once?',
			correct: ['The order of the words doesn’t matter', 'Partial sums can be added in the end'],
			wrong: ['Every word has its own checksum', 'Carries can be ignored in the parts'],
			why: 'Addition in ones’ complement is commutative and associative (kommutativ und assoziativ). Carries must be added in each part, too.'
		}
	]
};
