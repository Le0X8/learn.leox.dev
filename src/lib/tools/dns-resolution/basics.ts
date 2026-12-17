import type { Difficulty } from '#lib/trainer/exercise.js';
import type { QuestionSource } from '#lib/trainer/quiz.js';

export const basics: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		{
			text: 'What does a DNS server do?',
			answer: 'It translates names into IP addresses',
			wrong: [
				'It assigns IP addresses to new hosts',
				'It forwards packets to other networks',
				'It stores copies of popular websites'
			],
			why: 'It can also do the opposite and find the name for an address. Assigning addresses is the task of DHCP.'
		},
		{
			text: 'Which layer of the TCP/IP model does DNS belong to?',
			answer: 'Application layer',
			wrong: ['Transport layer', 'Network layer', 'Link layer'],
			why: 'It helps the network, but technically it is an application that exchanges messages over UDP.'
		},
		{
			text: 'What do DNS queries normally use?',
			answer: 'UDP, port 53',
			wrong: ['TCP, port 80', 'UDP, port 67', 'TCP, port 22'],
			why: 'A query and its answer fit into one datagram each, so a TCP handshake would only take time.'
		},
		{
			text: 'What are advantages of names over IP addresses?',
			correct: ['They are easier to remember', 'A service can move to another address unnoticed'],
			wrong: [
				'Routers can forward them faster',
				'Connections to them are always encrypted',
				'They work without any server'
			],
			why: 'If a service moves, only its DNS entry has to change. Routers only work with addresses.'
		}
	],
	medium: [
		{
			text: 'How do a PC and its local DNS server usually share the work?',
			answer: 'The PC asks recursively, the server iteratively',
			wrong: [
				'The PC asks iteratively, the server recursively',
				'Both of them ask recursively',
				'Both of them ask iteratively'
			],
			why: 'The PC wants a finished answer. The root and TLD servers only give referrals, which keeps their load low.'
		},
		{
			text: 'How can DNS distribute load (Lastverteilung) across several web servers?',
			answer: 'It returns their addresses in changing order',
			wrong: [
				'It forwards the web pages itself',
				'It measures the load of every router on the way',
				'It gives each user a different name'
			],
			why: 'One name may have several addresses, and clients usually try the first one.'
		},
		{
			text: 'Which statements about DNS are true?',
			correct: [
				'One name can have several IP addresses',
				'Several names can have the same IP address',
				'It can find the name for an IP address'
			],
			wrong: [
				'Each name belongs to exactly one computer',
				'Routers ask it before forwarding a packet'
			],
			why: 'The search for a name is called reverse lookup. Routers only work with addresses and don’t need names.'
		},
		{
			text: 'What are the benefits of DNS servers that keep answers in a cache for a while?',
			correct: [
				'Repeated queries are answered faster',
				'The root servers get fewer queries',
				'Known names still work during a short outage of other servers'
			],
			wrong: [
				'New addresses are known everywhere at once',
				'Nobody can manipulate the answers anymore'
			],
			why: 'How long an answer may be kept is stated in its TTL (time to live). Until then, a change may stay unnoticed.'
		}
	],
	hard: [
		{
			text: 'When does DNS use TCP instead of UDP?',
			answer: 'For answers that are too long for a datagram',
			wrong: [
				'For names with a top-level domain of a country',
				'For every query that is recursive',
				'For answers that come from a cache'
			],
			why: 'The server marks the shortened UDP answer, and the client asks again over TCP. Encrypted DNS over TLS uses TCP as well.'
		},
		{
			text: 'A website moves to a new server, and its DNS record is updated at once. Why do some users still reach the old one?',
			answer: 'Their DNS server still has the old address in its cache',
			wrong: [
				'Their router has stored the route to the old name',
				'Their browser ignores addresses that are too new',
				'The root server has to approve the change first'
			],
			why: 'The old answer is used until its TTL expires. It helps to lower the TTL before moving.'
		},
		{
			text: '`nslookup` returns the same address for two different websites. How is that possible?',
			answer: 'One web server hosts both of them',
			wrong: [
				'One of the two entries must be wrong',
				'They belong to the same top-level domain',
				'Both names are in the same cache'
			],
			why: 'Many names may lead to one address. The web server tells the sites apart by the `Host` header.'
		},
		{
			text: 'The DNS server of a company is down. What still works on its computers?',
			correct: [
				'Connections to IP addresses',
				'Names that the computer has cached itself',
				'Connections that are already open'
			],
			wrong: [
				'Opening a website for the first time',
				'Looking up names with `nslookup` on this server'
			],
			why: 'Names are only needed to find the address. After that, the packets are sent without DNS.'
		}
	]
};
