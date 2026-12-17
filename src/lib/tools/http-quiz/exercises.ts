import { int, pick, shuffle, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators, type Question } from '#lib/trainer/quiz.js';
import { state } from './state';

const versions = ['HTTP/1.0', 'HTTP/1.1', 'HTTP/2', 'HTTP/3'] as const;

const classes = [
	'Information',
	'Success (Erfolg)',
	'Redirection (Umleitung)',
	'Client error (Clientfehler)',
	'Server error (Serverfehler)'
];

const hosts = ['shop.example.org', 'news.example.com', 'maps.example.net'];
const resources = ['/opening-hours', '/images/logo.svg', '/articles/july', '/contact'];
const programs = ['curl/8.9.1', 'Wget/1.24', 'ExampleBrowser/12.0'];

interface Message {
	host: string;
	resource: string;
	program: string;
	code: string;
}

function randomRequest(rng: Rng, extra: string[] = []): Message {
	const host = pick(rng, hosts);
	const resource = pick(rng, resources);
	const program = pick(rng, programs);
	return {
		host,
		resource,
		program,
		code: [
			`GET ${resource} HTTP/1.1`,
			`Host: ${host}`,
			`User-Agent: ${program}`,
			'Accept-Language: de, en;q=0.7',
			...extra
		].join('\n')
	};
}

function statusClass(rng: Rng): Question {
	const first = int(rng, 1, 5);
	return {
		text: `What do status codes of the form ${first}xx stand for?`,
		answer: classes[first - 1],
		wrong: shuffle(
			rng,
			classes.filter((_, index) => index !== first - 1)
		).slice(0, 3),
		why: '1xx: information, 2xx: success, 3xx: redirection, 4xx: the client made a mistake, 5xx: the server failed.'
	};
}

type Kind = 'versions' | 'status' | 'messages' | 'state';

export const httpQuiz: TrainerDefinition<Kind, never> = {
	slug: 'http-quiz',
	kinds: {
		versions: 'HTTP versions',
		status: 'Status codes',
		messages: 'Read HTTP messages',
		state: 'Caches and cookies'
	},
	difficulties: {
		easy: 'The most important facts',
		medium: 'Reasons and typical cases',
		hard: 'Details and pitfalls'
	},
	targetSeconds: { versions: 20, status: 20, messages: 25, state: 25 },
	generators: quizGenerators<Kind>({
		state,
		versions: {
			easy: classify('Which version introduced this, or works this way?', versions, [
				{
					text: 'After each object, the connection is closed by default.',
					answer: 'HTTP/1.0',
					why: 'So every image on a page needs its own TCP handshake.'
				},
				{
					text: 'Connections stay open by default, so further objects can follow.',
					answer: 'HTTP/1.1',
					why: 'These are persistent connections (persistente Verbindungen).'
				},
				{
					text: 'Several requests and responses share one TCP connection at the same time.',
					answer: 'HTTP/2',
					why: 'It splits messages into frames of different streams and mixes them (Multiplexing).'
				},
				{
					text: 'Which statements about HTTP/3 are true?',
					correct: ['It runs on top of QUIC', 'It sends its data in UDP datagrams'],
					wrong: [
						'It needs a TCP handshake first',
						'It works without any encryption',
						'It has no status codes anymore'
					],
					why: 'QUIC replaces TCP and always encrypts. Methods, status codes and header fields are still the same.'
				}
			]),
			medium: [
				...classify('Which version is meant?', versions, [
					{
						text: 'A page with 12 images needs 13 TCP connections, one after another or in parallel.',
						answer: 'HTTP/1.0',
						why: 'One connection for the page and one for each image.'
					},
					{
						text: 'One connection is reused, but a slow response holds up all that come after it.',
						answer: 'HTTP/1.1',
						why: 'Responses have to arrive in the order of the requests, so browsers open several connections.'
					},
					{
						text: 'Streams are independent at the HTTP level, but one lost TCP segment stops all of them.',
						answer: 'HTTP/2',
						why: 'TCP delivers bytes strictly in order and knows nothing about the streams.'
					},
					{
						text: 'Which versions can send parts of several responses in turns over one connection?',
						correct: ['HTTP/2', 'HTTP/3'],
						wrong: ['HTTP/1.0', 'HTTP/1.1'],
						why: 'Both use streams (Multiplexing). In HTTP/2, a lost TCP segment still stops all of them, and in HTTP/3 only the stream it belongs to.'
					}
				])
			],
			hard: [
				{
					text: 'Which part of HTTP stayed basically the same from version 1.1 to 3?',
					answer: 'Methods, status codes and header fields',
					wrong: [
						'The format of the bytes on the line',
						'The transport protocol below',
						'The way responses are ordered'
					],
					why: 'The newer versions only change how messages are transported, not what they mean.'
				},
				{
					text: 'What does QUIC have to provide itself because UDP does not?',
					correct: [
						'Retransmission of lost data',
						'Congestion control',
						'The right order within a stream'
					],
					wrong: ['Port numbers', 'Routing between networks'],
					why: 'UDP only adds ports and a checksum to IP, and IP does the routing. QUIC also includes encryption.'
				},
				{
					text: 'A page and its images are loaded with HTTP/1.0 without parallel connections. How long does each object take at least, not counting its transmission time?',
					answer: 'Two round trips',
					wrong: ['One round trip', 'Half a round trip', 'Three round trips'],
					why: 'One round trip for the TCP handshake, and another one for request and response.'
				},
				{
					text: 'Which versions can transfer several objects over the same connection by default?',
					correct: ['HTTP/1.1', 'HTTP/2', 'HTTP/3'],
					wrong: ['HTTP/1.0'],
					why: 'Connections are persistent from 1.1 on. The newer versions can also mix the objects instead of sending them one after another.'
				}
			]
		},
		status: {
			easy: [
				statusClass,
				statusClass,
				{
					text: 'Which categories of status codes report an error?',
					correct: ['4xx', '5xx'],
					wrong: ['1xx', '2xx', '3xx'],
					why: '4xx means that the request was wrong, and 5xx that the server failed. 2xx stands for success, and 3xx for a redirection.'
				},
				{
					text: 'A request contains a typo in the path. Which category does the response belong to?',
					answer: '4xx',
					wrong: ['5xx', '3xx', '2xx'],
					why: 'The mistake is in the request, so the client is responsible. The code is 404 (Not Found).'
				}
			],
			medium: [
				{
					text: 'You are logged in, but you may not open this page. Which code fits?',
					answer: '403 Forbidden',
					wrong: ['503 Service Unavailable', '302 Found', '204 No Content'],
					why: 'The server understood the request and refuses it. That is a matter of the client, so 4xx.'
				},
				{
					text: 'Which of these status codes say that the problem is on the side of the server?',
					correct: ['502 Bad Gateway', '503 Service Unavailable'],
					wrong: ['403 Forbidden', '307 Temporary Redirect', '429 Too Many Requests'],
					why: 'All 5xx codes are server errors. With 403 and 429, the server works but refuses the request, so they are client errors.'
				},
				{
					text: 'A page is at another address for a short time only. Which code fits?',
					answer: '307 Temporary Redirect',
					wrong: ['308 Permanent Redirect', '410 Gone', '201 Created'],
					why: 'As the move is not permanent, browsers and search engines should keep the old address.'
				},
				{
					text: 'A server creates a new user account, as requested. Which code fits?',
					answer: '201 Created',
					wrong: ['102 Processing', '302 Found', '502 Bad Gateway'],
					why: 'This is a success that also tells that something new exists now.'
				}
			],
			hard: [
				{
					text: 'A browser already has an image and asks whether it has changed. It has not. Which code fits?',
					answer: '304 Not Modified',
					wrong: ['204 No Content', '404 Not Found', '409 Conflict'],
					why: 'The response has no body, and the browser uses its cached copy.'
				},
				{
					text: 'A program sends 500 requests per second and gets an error because of that. Which code fits?',
					answer: '429 Too Many Requests',
					wrong: ['503 Service Unavailable', '405 Method Not Allowed', '508 Loop Detected'],
					why: 'The server works, but this client exceeds its limit. So it is a client error.'
				},
				{
					text: 'A web server forwards a request to another server and gets an invalid answer. Which code fits?',
					answer: '502 Bad Gateway',
					wrong: ['400 Bad Request', '303 See Other', '406 Not Acceptable'],
					why: 'The client did nothing wrong. Something behind the web server failed.'
				},
				{
					text: 'After which of these responses does a browser usually send another request on its own?',
					correct: ['302 Found', '307 Temporary Redirect', '308 Permanent Redirect'],
					wrong: ['201 Created', '304 Not Modified'],
					why: 'The three redirections name a new address in the `Location` header. 304 is a 3xx code as well, but the browser simply uses its cached copy.'
				}
			]
		},
		messages: {
			easy: [
				(rng) => {
					const { code } = randomRequest(rng);
					return {
						text: 'Is this a request or a response, and how can you tell?',
						code,
						answer: 'A request, since it starts with a method',
						wrong: [
							'A response, since it starts with a method',
							'A request, since it contains header fields',
							'A response, since it names a program'
						],
						why: 'Requests start with method, path and version. Both kinds of messages contain header fields.'
					};
				},
				(rng) => {
					const { code, host, resource } = randomRequest(rng);
					return {
						text: 'Which address was probably entered in the browser?',
						code,
						answer: `\`http://${host}${resource}\``,
						wrong: [
							`\`http://${resource.slice(1)}/${host}\``,
							`\`http://${host}/\``,
							`\`http://${hosts.find((other) => other !== host)}${resource}\``
						],
						why: 'The path is in the first line, and the server is in the `Host` header.'
					};
				},
				{
					text: 'What does the first line of an HTTP/1.1 request contain?',
					correct: ['A method such as `GET`', 'The path of the resource', 'The version of HTTP'],
					wrong: ['A status code', 'The name of the browser'],
					why: 'The status code is in the first line of the response. The name of the browser follows in the header field `User-Agent`.'
				}
			],
			medium: [
				(rng) => {
					const { code } = randomRequest(rng);
					return {
						text: 'Does the server close the connection after its response?',
						code,
						answer: 'No, it stays open by default in this version',
						wrong: [
							'Yes, it closes by default in this version',
							'Yes, because GET requests need no connection',
							'No, HTTP connections are never closed'
						],
						why: 'From HTTP/1.1 on, connections are persistent unless one side asks for the opposite.'
					};
				},
				(rng) => {
					const { code } = randomRequest(rng, ['Connection: close']);
					return {
						text: 'What does the last line achieve?',
						code,
						answer: 'The connection is closed after the response',
						wrong: [
							'The server closes without any response',
							'The connection stays open for more requests',
							'The server deletes the requested file'
						],
						why: 'HTTP/1.1 would keep the connection open by default. This header turns that off.'
					};
				},
				{
					text: 'Why does a request contain a `Host` header although the TCP connection already leads to the server?',
					answer: 'One server can host several websites',
					wrong: [
						'Routers need it to forward the request',
						'The server needs it to find the client',
						'It replaces the DNS lookup'
					],
					why: 'All of these names can lead to the same IP address. Only the header tells which website is meant.'
				},
				{
					text: 'What can a server learn from the header fields of a request?',
					correct: [
						'Which program probably sent it',
						'Which languages the user prefers',
						'Which website on this server is meant'
					],
					wrong: ['Which routers the request passed', 'Which MAC address the client has'],
					why: 'The fields are `User-Agent`, `Accept-Language` and `Host`. Programs can send false values, so a server should not rely on them.'
				}
			],
			hard: [
				{
					text: 'How does the receiver know where the header of an HTTP/1.1 message ends?',
					answer: 'By an empty line',
					wrong: ['By its fixed length', 'By the first zero byte', 'By the end of the segment'],
					why: 'Header lines end with `\\r\\n`, and an additional `\\r\\n` follows the last one.'
				},
				{
					text: 'What can tell a browser where the body of an HTTP/1.1 response ends?',
					correct: [
						'The `Content-Length` header',
						'The last chunk in chunked encoding',
						'The end of the connection, if neither is given'
					],
					wrong: ['The end of a TCP segment', 'An empty line in the body'],
					why: 'TCP is a byte stream, so segment borders mean nothing. An empty line ends the header, but the body may contain as many as it likes.'
				},
				{
					text: 'How does a server recognize a user again, although HTTP is stateless (zustandslos)?',
					answer: 'The browser sends a cookie with every request',
					wrong: [
						'The server remembers the port of the browser',
						'The TCP connection stays open for days',
						'The `Host` header contains the user name'
					],
					why: 'The server sets the cookie once, and the browser then includes it each time.'
				},
				(rng) => {
					const length = int(rng, 3, 8) * 100;
					return {
						text: `This is the start of a response. The header and ${length - 150} bytes of the body have arrived so far. What does the browser do?`,
						code: `HTTP/1.1 203 Non-Authoritative Information\nContent-Type: text/plain\nContent-Length: ${length}`,
						answer: 'It waits for 150 more bytes',
						wrong: [
							'It shows the page as complete',
							'It sends the request again',
							'It opens a second connection for the rest'
						],
						why: `\`Content-Length\` counts the bytes of the body, without the header: ${length} − ${length - 150} = 150.`
					};
				}
			]
		}
	})
};
