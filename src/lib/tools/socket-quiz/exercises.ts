import { int, shuffle, type Rng, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { layout, randomStruct, structCode, wrongNumbers } from './structs';

type Kind = 'byte-order' | 'messages' | 'calls' | 'tcp';

/** Four different hex digits, so that every reordering is a different number. */
const hexDigits = (rng: Rng) => shuffle(rng, [...'3456789ABCDEF']).slice(0, 4);

export const socketQuiz: TrainerDefinition<Kind, never> = {
	slug: 'socket-quiz',
	kinds: {
		'byte-order': 'Network byte order',
		messages: 'Structs and buffers',
		calls: 'Socket functions',
		tcp: 'TCP servers and clients'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'Read code and calculate',
		hard: 'Pitfalls and special cases'
	},
	targetSeconds: { 'byte-order': 25, messages: 30, calls: 25, tcp: 30 },
	generators: quizGenerators<Kind>({
		'byte-order': {
			easy: [
				(rng) => {
					const [a, b, c, d] = hexDigits(rng);
					return {
						text: `A little-endian PC converts the \`uint16_t\` value \`0x${a}${b}${c}${d}\` with \`htons\` and sends it. In which order do the bytes travel?`,
						answer: `\`${a}${b} ${c}${d}\``,
						wrong: [`\`${c}${d} ${a}${b}\``, `\`${d}${c} ${b}${a}\``, `\`${b}${a} ${d}${c}\``],
						why: 'Network byte order is big-endian: the most significant byte comes first. Only whole bytes are reordered, never the digits inside them.'
					};
				},
				{
					text: 'What is network byte order?',
					answer: 'Big-endian: most significant byte first',
					wrong: [
						'Little-endian: least significant byte first',
						'The byte order of the sender',
						'The byte order of the receiver'
					],
					why: 'A fixed order (Netzwerk-Byte-Reihenfolge) means that no host has to know the architecture of the other.'
				},
				{
					text: 'Which function is meant for preparing a `uint32_t` for sending?',
					answer: '`htonl`',
					wrong: ['`ntohl`', '`htons`', '`ntohs`'],
					why: 'The name says it: host to network long. The `s` versions are for 16 bits, the `ntoh` versions for receiving.'
				},
				{
					text: 'Which of these need no byte order conversion before sending?',
					correct: ['A single `uint8_t`', 'A text in a `char` array'],
					wrong: ['A `uint16_t` with a port', 'A `uint32_t` with a length'],
					why: 'The order only matters for numbers that consist of several bytes. Each character of a text is a byte of its own.'
				}
			],
			medium: [
				(rng) => {
					const value = int(rng, 2, 120);
					return {
						text: `A little-endian sender writes the \`uint16_t\` value ${value} into a message but forgets \`htons\`. The receiver calls \`ntohs\` as usual. Which number does it get?`,
						answer: String(value * 256),
						wrong: [String(value), String(value + 256), String(65535 - value)],
						why: `The bytes arrive in the wrong order. The low byte ${value} becomes the high byte: ${value} · 256 = ${value * 256}.`
					};
				},
				{
					text: 'Which line is missing before `room` can be used?',
					code: 'uint16_t room;\nmemcpy(&room, buf + 4, sizeof(room));\n// ?\nprintf("Room %d\\n", room);',
					answer: '`room = ntohs(room);`',
					wrong: ['`room = ntohl(room);`', '`room = atoi(buf);`', '`room = sizeof(room);`'],
					why: '`memcpy` copies the bytes as they arrived. A 16-bit value then has to be converted from network to host order.'
				},
				{
					text: 'A message contains a number as text, such as `"2048"`. Why does it need no byte order conversion?',
					answer: 'Every character is a single byte of its own',
					wrong: [
						'Text is always stored in big-endian order',
						'`strlen` already converts it',
						'The socket converts text automatically'
					],
					why: 'Byte order only matters within values that span several bytes. The characters are sent one after the other.'
				},
				{
					text: 'Which of these values need a conversion such as `htons` or `htonl` before sending?',
					correct: ['A `uint16_t` with a length', 'A `uint32_t` with a timestamp'],
					wrong: [
						'A `uint8_t` with a version',
						'A text of 20 characters',
						'An array of `uint8_t` with an image'
					],
					why: 'Only numbers with more than one byte have a byte order. Texts and images are sequences of single bytes.'
				}
			],
			hard: [
				(rng) => {
					const [a, b, c, d] = hexDigits(rng);
					return {
						text: `The bytes \`${a}${b} ${c}${d}\` arrive in this order. A little-endian PC copies them into a \`uint16_t\` without calling \`ntohs\`. Which value does it see?`,
						answer: `\`0x${c}${d}${a}${b}\``,
						wrong: [`\`0x${a}${b}${c}${d}\``, `\`0x${d}${c}${b}${a}\``, `\`0x${b}${a}${d}${c}\``],
						why: 'Little-endian treats the first byte as the least significant one, so the two bytes appear swapped.'
					};
				},
				(rng) => {
					const value = int(rng, 2, 250);
					return {
						text: 'On a little-endian PC, the wrong function is used for a 16-bit field. What does `count` contain afterwards?',
						code: `uint16_t count = htonl(${value});`,
						answer: '0',
						wrong: [String(value), String(value * 256), '65535'],
						why: `\`htonl\` moves the ${value} into the highest of four bytes. The 16-bit field only keeps the two lowest bytes, which are 0.`
					};
				},
				{
					text: 'Two little-endian PCs exchange `uint32_t` values, and both programs skip all conversions. Which statements are true?',
					correct: [
						'Between these two PCs, the values arrive correctly',
						'A big-endian device would read wrong values'
					],
					wrong: [
						'The operating system converts the values by itself',
						'The values arrive wrong, but only if they exceed 255',
						'TCP rejects segments in the wrong byte order'
					],
					why: 'The two mistakes cancel each other out. Nobody else converts anything: for the network, this is just a sequence of bytes.'
				},
				{
					text: 'A message consists of a `uint8_t kind`, a `uint32_t time` and a text. What has to be converted?',
					answer: 'Only `time`',
					wrong: ['`time` and the text', '`kind` and `time`', 'All three'],
					why: '`kind` is a single byte, and the text is a sequence of single bytes. Only `time` spans several bytes.'
				}
			]
		},
		messages: {
			easy: [
				(rng) => {
					const struct = randomStruct(rng);
					const { size } = layout(struct, true);
					return {
						text: 'What is `sizeof(struct reading)`?',
						code: structCode(struct, true),
						answer: String(size),
						wrong: wrongNumbers(size, [
							layout(struct, false).size,
							struct.length,
							struct.length * 4
						]),
						why: `Packed structs have no gaps, so the sizes add up: ${struct.map((member) => member.size).join(' + ')} = ${size}.`
					};
				},
				{
					text: 'Why are structs for message headers often declared as packed?',
					answer: 'So that the compiler inserts no padding between the fields',
					wrong: [
						'So that the fields are converted to network byte order',
						'So that the message is compressed before it is sent',
						'So that the receiver cannot change the fields'
					],
					why: 'Padding (Füllbytes) depends on the compiler and the architecture. Both sides have to agree on every single byte.'
				},
				{
					text: 'The header struct `h` is at the beginning of `char *buf`. Where does the data behind it start?',
					answer: '`buf + sizeof(h)`',
					wrong: ['`buf + sizeof(&h)`', '`buf + 1`', '`&h + sizeof(buf)`'],
					why: '`buf` counts in bytes, so the size of the header leads exactly behind it. `sizeof(&h)` is only the size of a pointer.'
				},
				{
					text: 'Which statements about `memcpy(a, b, n)` are true?',
					correct: ['It copies exactly `n` bytes', 'It reads from `b` and writes to `a`'],
					wrong: [
						'It stops at the first zero byte',
						'It reserves the memory for `a`',
						'It checks whether `a` is large enough'
					],
					why: 'The target comes first, as in an assignment. The program has to make sure that there is enough space.'
				}
			],
			medium: [
				(rng) => {
					const header = int(rng, 5, 12);
					const received = header * 2 + int(rng, 3, 60);
					return {
						text: `\`recvfrom\` returns ${received}. The message starts with a packed header of ${header} bytes, followed by a text. How many bytes long is the text?`,
						answer: String(received - header),
						wrong: [String(received), String(received + header), String(header)],
						why: `The return value counts the whole datagram, including the header: ${received} − ${header} = ${received - header}.`
					};
				},
				(rng) => {
					const struct = randomStruct(rng);
					const last = struct.length - 1;
					const offset = layout(struct, true).offsets[last];
					return {
						text: `At which offset (in bytes) does \`${struct[last].name}\` start?`,
						code: structCode(struct, true),
						answer: String(offset),
						wrong: wrongNumbers(offset, [
							layout(struct, false).offsets[last],
							last,
							offset + struct[last].size
						]),
						why: `Without padding, the field starts right after the ones before it: ${struct
							.slice(0, last)
							.map((member) => member.size)
							.join(' + ')} = ${offset}.`
					};
				},
				{
					text: 'A datagram contains a text of `n` bytes without a terminating zero byte. How can the receiver print it safely? There is space left in the buffer.',
					correct: [
						"Set `text[n] = '\\0'` and use `%s`",
						'Print `n` characters in a loop',
						'Use `%.*s` with `n` as the precision'
					],
					wrong: ['Use `%s` directly', 'Use `%s` after checking `strlen(text) == n`'],
					why: '`%s` and `strlen` read until they find a zero byte, which may be far beyond the received data.'
				},
				{
					text: 'What is wrong with this code on a 64-bit system?',
					code: 'char *msg = malloc(200);\n// ... write 200 bytes to msg ...\nsend(sock, msg, sizeof(msg), 0);',
					answer: 'It sends only 8 bytes',
					wrong: [
						'It sends 1600 bytes',
						'It sends the address instead of the content',
						"It doesn't compile"
					],
					why: '`msg` is a pointer, so `sizeof(msg)` is the size of the pointer, not of the memory it points to.'
				}
			],
			hard: [
				(rng) => {
					let struct = randomStruct(rng);
					while (layout(struct, false).size === layout(struct, true).size)
						struct = randomStruct(rng);
					const { size } = layout(struct, false);
					const packedSize = layout(struct, true).size;
					return {
						text: 'This struct is not packed. What is `sizeof(struct reading)` on a usual 64-bit system?',
						code: structCode(struct, false),
						answer: String(size),
						wrong: wrongNumbers(size, [packedSize, struct.length * 4, struct.length * 8]),
						why: `Every field starts at a multiple of its own size, here at ${layout(struct, false).offsets.join(', ')}, and the total is a multiple of the largest field. This adds ${size - packedSize} bytes of padding.`
					};
				},
				{
					text: 'The sender fills in `h.length`. What is the danger of this code?',
					code: 'char text[64];\nmemcpy(text, buf + sizeof(h), ntohs(h.length));',
					answer: 'A large `length` makes it write beyond `text`',
					wrong: [
						'It stops copying at the first zero byte',
						'`text` is in the wrong byte order afterwards',
						'`h.length` is overwritten while copying'
					],
					why: 'Never trust lengths from the network. This is a buffer overflow (Pufferüberlauf): check against the size of `text` and the received bytes first.'
				},
				{
					text: 'A UDP server receives a message with a header that contains the length of the text. What should it check before using the text?',
					correct: [
						'That `recvfrom` did not return -1',
						'That the whole header arrived',
						'That the length matches the received bytes'
					],
					wrong: ['That the sender called `bind`', 'That the message ends with a zero byte'],
					why: 'Anyone can send any bytes to the server, so each of these values may be wrong. A zero byte is not needed if the length is known.'
				},
				{
					text: '`recvfrom` fails and returns -1. What does the comparison yield on a 64-bit system?',
					code: 'ssize_t n = recvfrom(sock, buf, sizeof(buf), 0, NULL, NULL);\nif (n < sizeof(h)) return;',
					answer: 'False, because -1 becomes a huge number',
					wrong: [
						'True, because -1 is less than any size',
						'True, because errors always count as 0',
						"Nothing, because it doesn't compile"
					],
					why: '`sizeof` is unsigned, so C converts `n` as well. Check `n < 0` first, or cast the size to `ssize_t`.'
				}
			]
		},
		tcp: {
			easy: [
				{
					text: 'What does a TCP client call after `socket` to reach a server?',
					answer: '`connect`',
					wrong: ['`accept`', '`listen`', '`bind`'],
					why: 'It starts the three-way handshake with the address and port of the server.'
				},
				{
					text: 'What does `listen` do?',
					answer: 'It makes a socket ready for incoming connections',
					wrong: [
						'It waits until the first client has connected',
						'It reads the first message of a client',
						'It reserves a port number for the socket'
					],
					why: 'It returns immediately. Waiting happens in `accept`, and the port is set with `bind`.'
				},
				{
					text: '`recv` returns 0 on a TCP socket. What does this mean?',
					answer: 'The other side has closed the connection',
					wrong: [
						'No data has arrived so far',
						'An error occurred, see `errno`',
						'The other side sent an empty message'
					],
					why: 'If no data is there yet, `recv` simply waits. Errors are reported with -1.'
				},
				{
					text: 'A socket was created with `SOCK_STREAM`. What does TCP take care of?',
					correct: ['Lost data is sent again', 'Data arrives in the order it was sent'],
					wrong: [
						'Each `send` matches exactly one `recv`',
						'Nobody can read the data on the way',
						'Data arrives within a fixed time'
					],
					why: 'TCP delivers a reliable stream of bytes. It knows no messages, does not encrypt, and promises no delivery time.'
				}
			],
			medium: [
				{
					text: 'Why does a TCP server with one client have two sockets?',
					answer: 'One accepts new clients, one talks to this client',
					wrong: [
						'One is used for sending, the other for receiving',
						'One is for IPv4, the other for IPv6',
						'One is for data, the other for ACKs'
					],
					why: 'The listening socket never transports any data. `accept` creates another one for each connection.'
				},
				{
					text: 'Which of these functions are used by a typical TCP client?',
					correct: ['`socket`', '`connect`', '`recv`'],
					wrong: ['`listen`', '`accept`'],
					why: 'Only servers wait for connections. The client gets its port automatically, so it doesn’t need `bind` either.'
				},
				{
					text: 'What does this loop in a server achieve?',
					code: `while ((n = recv(client, buf, sizeof(buf), 0)) > 0)
    process(buf, n);
close(client);`,
					answer: 'It handles data until the client is done',
					wrong: [
						'It handles one message from each client',
						'It waits for the next client after each message',
						'It repeats `recv` until there is no error'
					],
					why: 'The loop ends with 0 (connection closed) or -1 (error). Both mean that this client is finished.'
				}
			],
			hard: [
				{
					text: 'A server calls `accept`, serves this client until it leaves, and only then calls `accept` again. A second client connects meanwhile. What happens to it?',
					answer: 'Its connection is set up, but it gets no answer for now',
					wrong: [
						'Its connection is refused, so `connect` returns -1',
						'It is served alternately with the first client',
						'It takes over the connection of the first client'
					],
					why: 'The operating system completes the handshake and puts the connection into a queue. To serve both, the server needs threads, processes or `poll`.'
				},
				{
					text: 'Several messages are sent over one TCP connection. How can the receiver separate them reliably?',
					correct: [
						'Each message starts with its length',
						'Each message ends with a character that never occurs inside',
						'All messages have the same, known length'
					],
					wrong: [
						'Each message is sent with its own call of `send`',
						'The sender waits a moment after each message'
					],
					why: 'TCP is a byte stream (Bytestrom): one `recv` may return half a message or several, no matter how they were sent.'
				},
				(rng) => {
					const wanted = int(rng, 6, 20) * 100;
					const sent = int(rng, 1, 5) * 100;
					return {
						text: `A program wants to send ${wanted} bytes over TCP, but \`send\` returns ${sent}. What should it do?`,
						answer: `Send the remaining ${wanted - sent} bytes`,
						wrong: [
							`Send all ${wanted} bytes again`,
							'Close the socket and reconnect',
							'Nothing, TCP sends the rest itself'
						],
						why: 'The system only accepted a part, for example because its send buffer is full. `send` has to be called in a loop.'
					};
				},
				{
					text: 'A server has to check a request before it answers. Which check is missing here?',
					code: `ssize_t n = recvfrom(s, buf, sizeof(buf), 0, from, &len);
struct request *r = (struct request *) buf;
if (r->kind > MAX_KIND) continue;
answer(r);`,
					answer: 'Whether `n` covers the whole struct',
					wrong: [
						'Whether `r` points to the start of `buf`',
						'Whether `buf` is larger than `n`',
						'Whether `kind` was sent in host byte order'
					],
					why: 'After an error or a very short datagram, `r->kind` would be old data from the buffer.'
				}
			]
		},
		calls: {
			easy: [
				{
					text: 'Which constant creates a UDP socket?',
					answer: '`SOCK_DGRAM`',
					wrong: ['`SOCK_STREAM`', '`AF_INET`', '`INADDR_ANY`'],
					why: 'UDP sends datagrams, TCP a byte stream (`SOCK_STREAM`). `AF_INET` selects IPv4.'
				},
				{
					text: 'Which function gives a server socket its fixed port?',
					answer: '`bind`',
					wrong: ['`connect`', '`accept`', '`listen`'],
					why: '`bind` links the socket to a local address and port, so that clients know where to send to.'
				},
				{
					text: 'How does a UDP server find out where to send its reply?',
					answer: "`recvfrom` stores the sender's address",
					wrong: [
						'`accept` returns the address of the client',
						'`bind` returns the address of the client',
						'It sends the reply to its own address'
					],
					why: 'UDP has no connection, so every datagram brings its own sender address. `sendto` then uses it as the target.'
				},
				{
					text: 'Which functions does a TCP server need, but a UDP server does not?',
					correct: ['`listen`', '`accept`'],
					wrong: ['`socket`', '`bind`', '`close`'],
					why: 'UDP has no connections, so there is nothing to accept. Both servers need a socket with a fixed port.'
				}
			],
			medium: [
				{
					text: 'In which order does a TCP server call these functions?',
					answer: '`socket`, `bind`, `listen`, `accept`',
					wrong: [
						'`socket`, `listen`, `bind`, `accept`',
						'`bind`, `socket`, `accept`, `listen`',
						'`socket`, `bind`, `accept`, `listen`'
					],
					why: 'First the socket, then its port, then it starts to wait for connections, and finally it takes them one by one.'
				},
				{
					text: 'Which statements about `bind` with `INADDR_ANY` are true?',
					correct: [
						'The server can be reached by all addresses of its machine',
						'The server still needs a port number'
					],
					wrong: [
						'The server gets a random free address',
						'The server accepts datagrams for any port',
						'Only programs on the same machine can reach the server'
					],
					why: '`INADDR_ANY` only means that the server does not choose a particular interface. To be reachable only locally, it would use `127.0.0.1`.'
				},
				{
					text: 'Does a UDP client have to call `bind`?',
					answer: 'No, it gets a free port when it first sends',
					wrong: [
						'No, because UDP clients have no port',
						'Yes, otherwise sending fails',
						'Yes, with the port of the server'
					],
					why: 'The operating system picks a temporary port. The server learns it from the sender address of the datagram.'
				},
				{
					text: 'What does `accept` return on success?',
					answer: 'A new socket for this one connection',
					wrong: [
						'The same socket, which is now connected',
						'The port number of the client',
						'The number of waiting clients'
					],
					why: 'The original socket keeps waiting for further clients, while the new one is used to talk to this client.'
				}
			],
			hard: [
				(rng) => {
					const [first, second] = [int(rng, 10, 40), int(rng, 50, 90)];
					return {
						text: `A client sends two UDP datagrams of ${first} and ${second} bytes. Both arrive. The server calls \`recvfrom\` once with a buffer of 500 bytes. What can it return?`,
						answer: `${first} or ${second}`,
						wrong: [`Only ${first + second}`, `Any number from 1 to ${first + second}`, 'Only 500'],
						why: 'UDP keeps the boundaries of messages: one call returns one datagram. It may be the second one, as UDP does not guarantee the order.'
					};
				},
				(rng) => {
					const [first, second] = [int(rng, 10, 40), int(rng, 50, 90)];
					return {
						text: `A client sends ${first} and then ${second} bytes over a TCP connection, which stays open. The server successfully calls \`recv\` once with a buffer of 500 bytes. What can it return?`,
						answer: `Any number from 1 to ${first + second}`,
						wrong: [
							`Either ${first} or ${second}`,
							`Only the first ${first}`,
							`Always all ${first + second}`
						],
						why: 'TCP is a byte stream (Bytestrom) without message boundaries. `recv` returns whatever has arrived so far, so programs have to call it in a loop.'
					};
				},
				(rng) => {
					const buffer = int(rng, 2, 5) * 100;
					const datagram = buffer + int(rng, 1, 5) * 100;
					return {
						text: `A UDP datagram of ${datagram} bytes arrives, but the buffer for \`recvfrom\` has only ${buffer} bytes. What happens to the rest?`,
						answer: 'It is cut off and lost',
						wrong: [
							'The next call returns it',
							'It is written behind the buffer',
							'The client sends it again'
						],
						why: 'Each call takes exactly one datagram from the queue and cuts off what does not fit. The buffer must be large enough for the largest message.'
					};
				},
				{
					text: '`sendto` reports success for a UDP datagram. What may still happen?',
					correct: [
						'The datagram gets lost',
						'It arrives after a datagram that was sent later',
						'No program is listening on the destination port'
					],
					wrong: [
						'The receiver gets only the first half in `recvfrom`, and the rest in the next call',
						'UDP sends it again until it is confirmed'
					],
					why: 'Success only means that the own system accepted the datagram. UDP neither confirms nor orders anything, but it never splits a datagram across calls.'
				}
			]
		}
	})
};
