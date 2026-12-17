import { int, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const mail = ['SMTP', 'POP3', 'IMAP'] as const;
const transports = ['TCP', 'UDP'] as const;

type Kind = 'requirements' | 'email' | 'p2p' | 'streaming' | 'delivery';

export const appProtocolsQuiz: TrainerDefinition<Kind, never> = {
	slug: 'app-protocols',
	kinds: {
		requirements: 'What applications need',
		email: 'E-mail',
		p2p: 'Peer-to-peer networks',
		streaming: 'Audio and video',
		delivery: 'DASH and CDNs'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'How they work',
		hard: 'Reasons and special cases'
	},
	targetSeconds: { requirements: 20, email: 20, p2p: 25, streaming: 25, delivery: 25 },
	generators: quizGenerators<Kind>({
		requirements: {
			easy: [
				{
					text: 'Which application can tolerate some lost data (Datenverlust)?',
					answer: 'A live video call',
					wrong: ['The download of a program', 'An e-mail', 'A bank transfer'],
					why: 'A short flicker doesn’t matter much there. A program with missing bytes is useless.'
				},
				{
					text: 'What is an elastic application (elastische Anwendung)?',
					answer: 'One that uses any available bandwidth',
					wrong: [
						'One that always needs the same bandwidth',
						'One that can run on any operating system',
						'One that changes its protocol during use'
					],
					why: 'A download gets faster or slower, but it works in any case. A video call needs a minimum.'
				},
				{
					text: 'Which applications are sensitive to delays (zeitkritisch)?',
					correct: ['A multiplayer shooter', 'A phone call over the Internet'],
					wrong: ['Sending an e-mail', 'A backup during the night'],
					why: 'Interaction suffers from more than a few hundred milliseconds.'
				}
			],
			medium: [
				...classify('Which transport protocol does it typically use?', transports, [
					{
						text: 'Web pages with HTTP/1.1',
						answer: 'TCP',
						why: 'Nothing may be missing. Only HTTP/3 changes to QUIC over UDP.'
					},
					{
						text: 'A voice call with RTP',
						answer: 'UDP',
						why: 'A repeated packet would come too late anyway.'
					},
					{
						text: 'A file transfer with FTP',
						answer: 'TCP',
						why: 'All bytes have to arrive in the right order, the time is less important.'
					}
				]),
				{
					text: 'What do neither TCP nor UDP offer?',
					correct: ['A guaranteed bandwidth', 'A guaranteed maximum delay'],
					wrong: ['A port for every application', 'A checksum'],
					why: 'IP offers no guarantees, so the layer above can’t, either.'
				}
			],
			hard: [
				{
					text: 'A sensor in a factory has to report emergencies within 20 ms. Why is TCP over the Internet not enough?',
					answer: 'It doesn’t promise when data arrives',
					wrong: [
						'It is too slow to send short messages at all',
						'It loses single messages without noticing',
						'It only allows one message per connection'
					],
					why: 'If a segment gets lost, it is repeated after a timeout, which can take far longer. Reliability and timing are different requirements.'
				},
				{
					text: 'Which requirements does online banking have?',
					correct: ['No loss of data', 'High security'],
					wrong: ['A high minimum bandwidth', 'Delays below 100 ms'],
					why: 'It transfers small amounts of data, and a second more or less doesn’t matter.'
				},
				{
					text: 'Which applications use UDP, although they can’t do without any of their data?',
					correct: [
						'DNS, which repeats the query after a while',
						'HTTP/3, which repeats lost data in QUIC'
					],
					wrong: ['SMTP, which expects an answer to every line', 'FTP, which uses two connections'],
					why: 'The application or a layer above UDP takes care of losses there. SMTP and FTP rely on TCP.'
				}
			]
		},
		email: {
			easy: [
				...classify('Which protocol is it?', mail, [
					{
						text: 'A mail server passes a message on to the server of the recipient.',
						answer: 'SMTP',
						why: 'The Simple Mail Transfer Protocol is for sending (push).'
					},
					{
						text: 'Folders and messages stay on the server, for use with several devices.',
						answer: 'IMAP',
						why: 'It also allows searching and reading single headers without downloading everything.'
					},
					{
						text: 'A simple program fetches all messages and deletes them on the server.',
						answer: 'POP3',
						why: 'The Post Office Protocol is made for one device that keeps all messages itself.'
					}
				]),
				{
					text: 'Which parts are needed to deliver e-mails?',
					correct: ['User agents', 'Mail servers', 'SMTP'],
					wrong: ['Trackers', 'Root servers for mail'],
					why: 'The user agent (Mailprogramm) hands the message to a mail server, which stores it in a queue and delivers it.'
				}
			],
			medium: [
				{
					text: 'Nadia sends an e-mail to Emil, whose computer is off. What happens?',
					answer: 'Emil’s mail server stores it until he fetches it',
					wrong: [
						'Nadia’s computer tries again until Emil is online',
						'The message is sent back to Nadia at once',
						'The nearest router keeps it in its queue'
					],
					why: 'Servers are always on. This is why e-mails aren’t sent directly between the computers of users.'
				},
				{
					text: 'What does MIME make possible?',
					answer: 'Sending images and other files by e-mail',
					wrong: [
						'Sending e-mails without a mail server',
						'Encrypting e-mails for a recipient',
						'Sorting e-mails into folders'
					],
					why: 'SMTP was made for lines of ASCII text. MIME describes the type of the content and how it was encoded as text.'
				},
				{
					text: 'Which statements about SMTP are true?',
					correct: [
						'It uses TCP',
						'It begins with a greeting (handshake) of both servers',
						'It can send several messages over one connection'
					],
					wrong: ['The recipient uses it to read messages', 'It sends messages over UDP'],
					why: 'After the greeting, messages are transferred, and finally the connection is closed.'
				}
			],
			hard: [
				{
					text: 'Someone writes and reads all e-mails in the browser. Where is SMTP still used?',
					answer: 'Between the mail servers of sender and recipient',
					wrong: [
						'Between the browser and the own mail server',
						'Between the browser and the recipient’s browser',
						'Nowhere, as HTTP replaces it completely'
					],
					why: 'HTTP only replaces the way between the user and the own server, in both directions.'
				},
				(rng) => {
					const size = int(rng, 2, 9) * 3;
					return {
						text: `An image of ${size} kB is attached to an e-mail. How large is it after the base64 encoding, without line breaks?`,
						answer: `${(size * 4) / 3} kB`,
						wrong: [`${size} kB`, `${size * 2} kB`, `${(size * 2) / 3} kB`],
						why: 'Base64 represents 3 bytes by 4 ASCII characters, so the data grows by a third.'
					};
				},
				{
					text: 'What does a mail program use from the header of a message with a PDF attached?',
					correct: [
						'`Content-Type`, to choose a program for it',
						'`Content-Transfer-Encoding`, to decode it'
					],
					wrong: ['`Subject`, to find the mail server', '`MIME-Version`, to check who sent it'],
					why: 'It turns the text back into the original bytes and opens them with a suitable program.'
				},
				{
					text: 'Does the line `From:` in an e-mail prove who sent it?',
					answer: 'No, the sender can write anything there',
					wrong: [
						'Yes, the mail server of the recipient fills it in',
						'Yes, SMTP compares it with the IP address',
						'No, it only contains the name of the server'
					],
					why: 'It is part of the text. Proof needs a digital signature or additional checks between mail servers.'
				}
			]
		},
		p2p: {
			easy: [
				{
					text: 'What does a tracker do in BitTorrent?',
					answer: 'It tells peers which other peers there are',
					wrong: [
						'It stores the complete file for everyone',
						'It encrypts the parts of the file',
						'It deletes peers that are too slow'
					],
					why: 'The data itself flows directly between the peers.'
				},
				{
					text: 'What is true for peers (Peers) in a peer-to-peer network?',
					correct: ['Each one is client and server at once', 'They can join and leave at any time'],
					wrong: ['Each one knows all the others', 'They are run by a common operator'],
					why: 'Peers are autonomous. The network has to cope with constant changes (Dynamik).'
				},
				{
					text: 'Why does BitTorrent divide a file into parts (chunks)?',
					answer: 'Peers can share single parts early',
					wrong: [
						'Larger files can’t be sent over TCP',
						'Nobody should be able to read the file',
						'The tracker can only store small files'
					],
					why: 'So even peers that have just begun help to distribute the file, and parts come from many peers at once.'
				}
			],
			medium: [
				{
					text: 'Which parts does a BitTorrent peer usually download first?',
					answer: 'The ones that few of its neighbors have',
					wrong: [
						'The ones at the beginning of the file',
						'The ones that most of its neighbors have',
						'The ones with the smallest size'
					],
					why: 'Rarest first: rare parts become more frequent, so that none of them disappears with a peer that leaves.'
				},
				{
					text: 'To whom does a BitTorrent peer mainly send its parts?',
					answer: 'To peers that send a lot to it',
					wrong: [
						'To peers with the lowest IP address',
						'To the tracker, which passes them on',
						'To every peer at exactly the same rate'
					],
					why: 'Tit for tat: it rewards sharing. Some others are chosen at random, so that new peers get a chance.'
				},
				{
					text: 'A peer-to-peer network without a structure looks for a file. Which ways are there?',
					correct: [
						'Ask a central server for it',
						'Pass the query on to all neighbors (flooding)',
						'Ask some well-connected superpeers'
					],
					wrong: ['Calculate the responsible peer from the name'],
					why: 'The last one only works in structured networks with a distributed hash table (verteilte Hashtabelle).'
				}
			],
			hard: [
				{
					text: 'What is the idea of a distributed hash table (DHT)?',
					answer: 'The hash of a key tells which peers store it',
					wrong: [
						'Every peer stores a copy of the whole table',
						'The tracker calculates the hash of each peer',
						'Files are encrypted with the hash of their name'
					],
					why: 'Each peer is responsible for a part of the keys. A query gets closer to it with every step, so no central index is needed.'
				},
				(rng) => {
					const neighbors = int(rng, 3, 5);
					const hops = 3;
					const reached = [1, 2, 3].reduce((sum, hop) => sum + neighbors ** hop, 0);
					return {
						text: `A query floods a peer-to-peer network. Each peer passes it on to ${neighbors} peers that haven’t seen it, for at most ${hops} hops. How many peers does it reach?`,
						answer: String(reached),
						wrong: [String(neighbors * hops), String(neighbors ** hops), String(reached + 10)],
						why: `${neighbors} + ${neighbors}^2 + ${neighbors}^3 = ${reached}. The load grows exponentially, which is why the number of hops is limited.`
					};
				},
				{
					text: 'Many people want the same large file. Which statements are true?',
					correct: [
						'With one server, the time grows with the number of users',
						'With peer-to-peer, every user adds upload capacity'
					],
					wrong: [
						'With peer-to-peer, the file has to be uploaded once per user by its owner',
						'With one server, the upload rate of the users matters most'
					],
					why: 'This is why peer-to-peer scales well (skaliert). The owner has to upload each part at least once.'
				},
				{
					text: 'A video call is set up by a server, but the video flows directly between the phones. What is this?',
					answer: 'A hybrid of client-server and peer-to-peer',
					wrong: [
						'Pure client-server, as there is a server',
						'Pure peer-to-peer, as data flows directly',
						'Neither of them, as phones aren’t computers'
					],
					why: 'The server is needed for finding and authenticating users, while the peers carry the load.'
				}
			]
		},
		streaming: {
			easy: [
				{
					text: 'What does streaming mean?',
					answer: 'Playback starts before the whole file has arrived',
					wrong: [
						'The file is sent without any compression',
						'The file is stored on the computer forever',
						'Playback starts once the whole file has arrived'
					],
					why: 'The rest only has to arrive in time for playing it without interruptions.'
				},
				{
					text: 'What is jitter?',
					answer: 'Variation of the delay from packet to packet',
					wrong: [
						'The loss of several packets in a row',
						'The delay of the very first packet',
						'The difference between upload and download rate'
					],
					why: 'It comes from changing queues in routers. Without a buffer, the playback would stutter.'
				},
				{
					text: 'What matters most in a phone call over the Internet?',
					correct: ['A short delay', 'Little jitter'],
					wrong: ['That no packet ever gets lost', 'That the call is stored'],
					why: 'It is the other way round for file transfers: losses aren’t acceptable there, but delays are.'
				}
			],
			medium: [
				{
					text: 'Why does a player wait for a few seconds before it starts a video?',
					answer: 'It fills a buffer that balances out jitter',
					wrong: [
						'It has to check the whole file for errors',
						'It looks for a server in another country',
						'It has to wait for the timeout of TCP'
					],
					why: 'While packets are late, the player shows what is in the buffer (Puffer). Data arrives at a varying rate, but is played at a constant one.'
				},
				{
					text: 'From which delay on does a conversation over the Internet become difficult?',
					answer: 'More than about 400 ms',
					wrong: ['More than about 5 ms', 'More than about 4 s', 'More than about 40 s'],
					why: 'Below 150 ms, nobody notices it. Above 400 ms, people keep interrupting each other.'
				},
				{
					text: 'Why are many videos streamed over HTTP and TCP instead of UDP?',
					correct: [
						'Firewalls usually let it through',
						'Ordinary web servers and caches can be used'
					],
					wrong: ['TCP guarantees a constant rate', 'UDP can’t transport videos at all'],
					why: 'The rate varies because of congestion control and repeated segments, but the buffer makes up for it.'
				}
			],
			hard: [
				(rng) => {
					const rate = int(rng, 3, 8);
					const line = rate - int(rng, 1, 2);
					const missing = rate - line;
					const buffered = int(rng, 4, 15) * missing;
					return {
						text: `A video needs ${rate} Mbit/s, but the line now only provides ${line} Mbit/s. There are ${buffered * rate} Mbit in the buffer. How long can the player go on?`,
						answer: `${(buffered * rate) / missing} s`,
						wrong: [
							`${buffered} s`,
							`${(buffered * rate) / missing + rate} s`,
							`${(2 * buffered * rate) / missing} s`
						],
						why: `The buffer loses ${rate} − ${line} = ${missing} Mbit per second: ${buffered * rate} / ${missing} = ${(buffered * rate) / missing} s.`
					};
				},
				{
					text: 'Why is a large buffer no solution for jitter in a video conference?',
					answer: 'The additional delay disturbs the call',
					wrong: [
						'It only works with stored videos that are short',
						'It makes the jitter in the network even larger',
						'It can only be used together with TCP'
					],
					why: 'Films can be loaded in advance, but a conversation happens right now.'
				},
				{
					text: 'A streaming service lets viewers pause and jump. Which statements are true?',
					correct: [
						'One or two seconds until it reacts are acceptable',
						'RTSP is a protocol for such commands'
					],
					wrong: [
						'It only works if the whole film was downloaded',
						'It needs delays below 150 ms, as a phone call does'
					],
					why: 'Stored media are far less demanding than interactive ones. With HTTP, the player simply requests another part.'
				}
			]
		},
		delivery: {
			easy: [
				{
					text: 'What is a content delivery network (CDN)?',
					answer: 'Copies of content in many places',
					wrong: [
						'A cable that is only used for videos',
						'A peer-to-peer network of all viewers',
						'A list of all web pages on the Internet'
					],
					why: 'The way to the user is short, and the original server has less to do.'
				},
				{
					text: 'What does DASH do during a video?',
					answer: 'It adapts the quality to the bandwidth',
					wrong: [
						'It skips scenes when the line is too slow',
						'It sends the video twice to avoid losses',
						'It reserves bandwidth in all routers'
					],
					why: 'It stands for Dynamic Adaptive Streaming over HTTP. So the picture gets worse for a while instead of stopping.'
				},
				{
					text: 'What are the benefits of a CDN?',
					correct: ['Shorter delays for users', 'Less load on the original server'],
					wrong: ['Content is always encrypted', 'Every file only exists once'],
					why: 'On the other hand, copies have to be distributed and updated.'
				}
			],
			medium: [
				{
					text: 'Who decides in DASH which quality is loaded next?',
					answer: 'The client',
					wrong: ['The server', 'The nearest router', 'The DNS server'],
					why: 'It measures the bandwidth and knows how full its buffer is. The server only provides files.'
				},
				{
					text: 'What does a manifest file contain in DASH?',
					answer: 'The addresses of all parts',
					wrong: [
						'The video in the lowest quality',
						'The names of all current viewers',
						'The route to the closest server'
					],
					why: 'The client loads it first and then requests one part after the other.'
				},
				{
					text: 'What does a server have to prepare for DASH?',
					correct: ['Divide the video into short parts', 'Encode every part in several qualities'],
					wrong: [
						'Open one connection per quality to each viewer',
						'Measure the bandwidth of each viewer'
					],
					why: 'After that, any web server can deliver the parts.'
				}
			],
			hard: [
				(rng) => {
					const rates = [1, 3, 6, 12];
					const index = int(rng, 1, 2);
					const measured = int(rng, rates[index] + 1, rates[index + 1] - 1);
					return {
						text: `A video is available with 1, 3, 6 and 12 Mbit/s. A DASH client measures ${measured} Mbit/s, and its buffer is nearly empty. Which version does it request?`,
						answer: `${rates[index]} Mbit/s`,
						wrong: rates.filter((rate) => rate !== rates[index]).map((rate) => `${rate} Mbit/s`),
						why: 'It takes the best quality that fits the bandwidth. A higher one would empty the buffer completely.'
					};
				},
				{
					text: 'How can a CDN lead users to a server that is close to them?',
					answer: 'DNS answers depend on where the query comes from',
					wrong: [
						'Every user has to enter the address of the closest server by hand',
						'The original server sends each packet to all servers of the CDN',
						'Routers copy the content while they forward it'
					],
					why: 'The name is the same for everyone. Alternatively, a manifest file can contain addresses of suitable servers.'
				},
				{
					text: 'What are the challenges of running a CDN?',
					correct: [
						'Choosing which content to store where',
						'Updating copies when the original changes',
						'Finding the best server for a user'
					],
					wrong: ['Giving every user a fixed IP address'],
					why: 'Storing everything everywhere would be too expensive, so popular content has priority.'
				}
			]
		}
	})
};
