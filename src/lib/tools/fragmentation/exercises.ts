import { int, pick, shuffle, type Field, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { bit, number, wholeNumber } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

const header = 20;

interface Fragment {
	/** Including the header. */
	length: number;
	more: 0 | 1;
	/** In units of 8 bytes. */
	offset: number;
}

/** Splits a datagram with a 20-byte header; `length` includes the header. */
export function fragment(length: number, mtu: number): Fragment[] {
	// Offsets count blocks of 8 bytes, so every fragment but the last needs a multiple of 8.
	const capacity = Math.floor((mtu - header) / 8) * 8;
	const data = length - header;
	if (length <= mtu) return [{ length, more: 0, offset: 0 }];
	return Array.from({ length: Math.ceil(data / capacity) }, (_, index) => {
		const start = index * capacity;
		const size = Math.min(capacity, data - start);
		return {
			length: size + header,
			more: start + size < data ? 1 : 0,
			offset: start / 8
		} as const;
	});
}

type Kind = 'split' | 'reassemble' | 'rules';

const tableHead = ['Fragment', 'ID', 'Length', 'More fragments', 'Offset'];

export const fragmentationTrainer: TrainerDefinition<Kind, never> = {
	slug: 'fragmentation',
	kinds: {
		split: 'Split a datagram',
		reassemble: 'Reassemble fragments',
		rules: 'MTU and header fields'
	},
	difficulties: {
		easy: '2 to 3 fragments, round numbers',
		medium: '3 to 5 fragments, usual MTUs',
		hard: 'MTUs that cannot be used completely'
	},
	targetSeconds: { split: 75, reassemble: 40, rules: 25 },
	generators: {
		split(rng, difficulty) {
			const mtu = {
				easy: pick(rng, [420, 820, 1220]),
				medium: pick(rng, [580, 620, 1300, 1420, 1492]),
				hard: pick(rng, [600, 750, 1006, 1280, 1400])
			}[difficulty];
			const capacity = Math.floor((mtu - header) / 8) * 8;
			const [min, max] = { easy: [2, 3], medium: [3, 5], hard: [3, 5] }[difficulty];
			const count = int(rng, min, max);
			const rest =
				difficulty === 'easy' ? int(rng, 1, capacity / 100 - 1) * 100 : int(rng, 10, capacity);
			const data = (count - 1) * capacity + rest;
			const id = int(rng, 100, 9999);
			const fragments = fragment(data + header, mtu);
			const field = (index: number, name: string, label: string, answer: number): Field => ({
				id: `${name}-${index}`,
				label: `${label} of fragment ${index + 1}`,
				format: name === 'more' ? bit : wholeNumber,
				answer: String(answer)
			});
			return {
				question: `An IPv4 datagram with ID ${id} is ${data + header} bytes long, including its header of ${header} bytes. The next link has an MTU of ${mtu} bytes. Which fragments does the router create?`,
				tables: [
					{
						head: tableHead,
						rows: fragments.map(({ length, more, offset }, index) => [
							String(index + 1),
							String(id),
							field(index, 'length', 'Total length', length),
							field(index, 'more', 'More fragments flag', more),
							field(index, 'offset', 'Offset', offset)
						])
					}
				],
				explanation: [
					`Every fragment has a header of its own, so ${mtu} − ${header} = ${mtu - header} bytes are left for data.${
						capacity === mtu - header
							? ' This is a multiple of 8.'
							: ` The offset counts blocks of 8 bytes, so only ${capacity} of them can be used.`
					}`,
					`The datagram contains ${data} bytes of data. The last fragment gets the remaining ${data} − ${count - 1} · ${capacity} = ${rest} bytes, and with the header ${rest + header}.`,
					`From one fragment to the next, the offset (Versatz) grows by ${capacity} / 8 = ${capacity / 8}.`,
					'The flag is 1 as long as more fragments follow, and 0 in the last one.'
				]
			};
		},

		reassemble(rng, difficulty) {
			const count = { easy: 2, medium: 3, hard: 4 }[difficulty];
			const capacity = int(rng, 30, 180) * 8;
			const rest = int(rng, 10, capacity);
			const data = (count - 1) * capacity + rest;
			const fragments = fragment(data + header, capacity + header);
			const id = int(rng, 100, 9999);
			const shown = difficulty === 'easy' ? fragments : shuffle(rng, fragments);
			const last = fragments[fragments.length - 1];
			return {
				question: `These IPv4 fragments arrive, each with a header of ${header} bytes. How long was the original datagram?`,
				givenTables: [
					{
						head: tableHead,
						rows: shown.map(({ length, more, offset }, index) => [
							String(index + 1),
							String(id),
							String(length),
							String(more),
							String(offset)
						])
					}
				],
				fields: [
					{
						id: 'data',
						label: 'Data in bytes, without headers',
						german: 'Nutzdaten',
						format: number,
						answer: String(data)
					},
					{
						id: 'length',
						label: 'Total length of the original datagram',
						german: 'Gesamtlänge des ursprünglichen Datagramms',
						format: number,
						answer: String(data + header),
						diagnose: (wrong) =>
							wrong === String(data + count * header)
								? 'The original had only one header.'
								: undefined
					}
				],
				explanation: [
					`The last fragment is the one whose flag is 0. It starts at byte ${last.offset} · 8 = ${last.offset * 8} of the data.`,
					`It carries ${last.length} − ${header} = ${last.length - header} bytes, so there are ${last.offset * 8} + ${last.length - header} = ${data} bytes of data.`,
					`With a single header: ${data} + ${header} = ${data + header} bytes.`
				]
			};
		},

		...quizGenerators<'rules'>({
			rules: {
				easy: [
					{
						text: 'What does the MTU of a link limit?',
						answer: 'The size of a packet that fits into one frame',
						wrong: [
							'The number of packets per second',
							'The number of routers that a packet may pass',
							'The time a packet may be on its way'
						],
						why: 'MTU stands for maximum transmission unit. For Ethernet, it is usually 1500 bytes, including the IP header.'
					},
					{
						text: 'What does the flag “more fragments” say in the last fragment?',
						answer: 'It is 0, since nothing follows',
						wrong: [
							'It is 1, since all fragments arrived',
							'It contains the number of fragments',
							'It contains the length of the datagram'
						],
						why: 'All fragments but the last have a 1. This is how the receiver knows where the datagram ends.'
					},
					{
						text: 'A router splits an IPv4 packet into fragments. What do all of its fragments have in common?',
						correct: ['The ID', 'The source address', 'The destination address'],
						wrong: ['The offset', 'The flag “more fragments”'],
						why: 'The ID tells the receiver which fragments belong together. The offset differs for each of them, and only the last one has the flag set to 0.'
					}
				],
				medium: [
					{
						text: 'In which unit does the offset field count?',
						answer: 'In blocks of 8 bytes',
						wrong: ['In single bytes', 'In blocks of 20 bytes', 'In whole fragments'],
						why: 'The field has only 13 bits, while a datagram can be up to 65535 bytes long. Blocks of 8 bytes make up for the missing 3 bits.'
					},
					{
						text: 'Which header fields does the destination need to put IPv4 fragments together again?',
						correct: ['ID', 'Offset', 'More fragments flag'],
						wrong: ['Time to live', 'Header checksum'],
						why: 'The ID tells what belongs together, the offset gives the position, and the flag shows where the datagram ends.'
					},
					{
						text: 'One of five fragments gets lost. What happens?',
						answer: 'The whole datagram is discarded',
						wrong: [
							'The router sends the fragment again',
							'The other four are passed to the application',
							'IP requests the missing fragment'
						],
						why: 'IP does not retransmit. The receiver waits for a while and then gives up, so TCP would have to send all the data again.'
					}
				],
				hard: [
					{
						text: 'A fragment with MTU 700 could hold 680 bytes of data behind its header. With MTU 710, it could hold 690. How many of these can be used if more fragments follow?',
						answer: '688',
						wrong: ['690', '680', '682'],
						why: 'All fragments but the last need a multiple of 8, because the next offset has to be a whole number: 86 · 8 = 688.'
					},
					{
						text: 'Which statements about fragments in IPv4 are true?',
						correct: [
							'They may take different routes',
							'They can be split again on the way',
							'If one is lost, all others are useless'
						],
						wrong: [
							'The next router puts them together again',
							'Only the first one has an IP header'
						],
						why: 'Each fragment is an independent IP packet with its own header. Only the destination puts them together.'
					},
					{
						text: 'A fragment has to pass a link with an even smaller MTU. What happens?',
						answer: 'It is split again, with offsets relative to the original',
						wrong: [
							'It is split again, with offsets starting from 0',
							'It is put together first and then split anew',
							'It is dropped, since fragments cannot be split'
						],
						why: 'Since all offsets refer to the original datagram, the receiver does not notice how often the data was split.'
					}
				]
			}
		})
	}
};
