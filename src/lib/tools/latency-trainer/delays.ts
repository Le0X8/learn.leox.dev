import { int, pick, type Difficulty, type Field, type Generator } from '#lib/trainer/exercise.js';
import { number, wholeNumber } from '#lib/trainer/formats.js';
import { classify, type QuestionSource } from '#lib/trainer/quiz.js';

const types = [
	'Processing (Verarbeitung)',
	'Queueing (Warteschlange)',
	'Transmission (Übertragung)',
	'Propagation (Ausbreitung)'
] as const;
const [processing, queueing, transmission, propagation] = types;

export interface Link {
	km: number;
	mbitPerSecond: number;
}

/** Microseconds; signals cover 200 km per millisecond. */
export function pathDelay(bytes: number, links: readonly Link[]) {
	const transmissions = links.map(({ mbitPerSecond }) => (bytes * 8) / mbitPerSecond);
	const propagations = links.map(({ km }) => km * 5);
	const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
	return {
		transmissions,
		propagations,
		transmission: sum(transmissions),
		propagation: sum(propagations)
	};
}

/** One packet through routers that store and forward it. */
export const endToEnd: Generator<'end-to-end', never> = (rng, difficulty) => {
	const bytes = difficulty === 'easy' ? 1250 : pick(rng, [500, 750, 1250, 1500]);
	const count = { easy: 1, medium: 2, hard: 3 }[difficulty];
	const links = Array.from({ length: count }, () => ({
		km: int(rng, 1, 40) * (difficulty === 'easy' ? 100 : 20),
		mbitPerSecond: pick(rng, difficulty === 'easy' ? [1, 10, 100] : [2, 5, 10, 20, 50, 100])
	}));
	const waiting = difficulty === 'hard' ? links.slice(1).map(() => int(rng, 2, 60) * 10) : [];
	const waited = waiting.reduce((a, b) => a + b, 0);
	const delay = pathDelay(bytes, links);
	const total = delay.transmission + delay.propagation + waited;
	return {
		question: `A packet of ${bytes} bytes crosses ${count === 1 ? 'this link' : `these links. Each router in between receives it completely before passing it on (store and forward)${waiting.length ? ', after the given time for processing and waiting' : ', and adds no other delay'}`}. Signals travel at 200,000 km/s. How long does it take from the first bit sent to the last bit received?`,
		givenTables: [
			{
				head: [
					'Link',
					'Length',
					'Data rate',
					...(waiting.length ? ['Delay in the router before'] : [])
				],
				rows: links.map(({ km, mbitPerSecond }, index) => [
					String(index + 1),
					`${km} km`,
					`${mbitPerSecond} Mbit/s`,
					...(waiting.length ? [index ? `${waiting[index - 1]} µs` : '–'] : [])
				])
			}
		],
		fields: [
			{
				id: 'transmission',
				label: `Transmission delay in µs${count > 1 ? ', all links together' : ''}`,
				german: 'Übertragungsverzögerung',
				format: number,
				answer: String(delay.transmission),
				diagnose: (wrong) =>
					wrong === String(delay.transmission / 8)
						? 'The rate is given in bits, so multiply the bytes by 8.'
						: undefined
			},
			{
				id: 'propagation',
				label: `Propagation delay in µs${count > 1 ? ', all links together' : ''}`,
				german: 'Signalverzögerung',
				format: number,
				answer: String(delay.propagation)
			},
			{
				id: 'total',
				label: 'End-to-end delay in µs',
				german: 'Ende-zu-Ende-Verzögerung',
				format: number,
				answer: String(total)
			}
		],
		explanation: [
			`Transmission: ${links.map(({ mbitPerSecond }, index) => `${bytes * 8} bits / ${mbitPerSecond} bits per µs = ${delay.transmissions[index]} µs`).join(', ')}. It depends on the size of the packet and the rate.`,
			`Propagation: a signal needs 5 µs per km. ${links.map(({ km }, index) => `${km} · 5 = ${delay.propagations[index]} µs`).join(', ')}. It only depends on the length of the link.`,
			`Together: ${delay.transmission} + ${delay.propagation}${waited ? ` + ${waited}` : ''} = ${total} µs.`
		]
	};
};

/** The slowest link determines the throughput. */
export const bottleneck: Generator<'throughput', never> = (rng, difficulty) => {
	const count = { easy: 2, medium: 3, hard: 3 }[difficulty];
	const sharing = difficulty === 'hard' ? int(rng, 3, 12) : 1;
	const shared = difficulty === 'hard' ? int(rng, 1, count - 1) : -1;
	const unit = difficulty === 'easy' ? 10 : 1;
	const shares: number[] = [];
	while (shares.length < count) {
		const share = int(rng, 2, difficulty === 'easy' ? 10 : 60) * unit;
		if (!shares.includes(share)) shares.push(share);
	}
	const rates = shares.map((share, index) => (index === shared ? share * sharing : share));
	const throughput = Math.min(...shares);
	const seconds = int(rng, 2, 40);
	// 8 bits per byte, so the file has a whole number of MB.
	const size = throughput * seconds;
	const fields: Field[] = [
		{
			id: 'throughput',
			label: 'Throughput in Mbit/s',
			german: 'Durchsatz',
			format: wholeNumber,
			answer: String(throughput),
			diagnose: (wrong) =>
				shared >= 0 && wrong === String(rates[shared])
					? 'The connections have to share this link.'
					: undefined
		},
		{
			id: 'time',
			label: `Seconds for a file of ${size} MB`,
			german: 'Übertragungsdauer',
			format: wholeNumber,
			answer: String(seconds * 8),
			diagnose: (wrong) =>
				wrong === String(seconds) ? 'The file is given in bytes, the rate in bits.' : undefined
		}
	];
	return {
		question: `A download crosses links with these data rates, one after the other. ${
			shared >= 0
				? `Link ${shared + 1} is shared equally by ${sharing} downloads, the others are used by this one only.`
				: 'Nobody else uses them.'
		} Which throughput is possible, ignoring headers and the time to start?`,
		given: rates.map((rate, index) => `Link ${index + 1}: ${rate} Mbit/s`),
		fields,
		explanation: [
			...(shared >= 0
				? [
						`Each of the ${sharing} downloads gets ${rates[shared]} / ${sharing} = ${shares[shared]} Mbit/s of link ${shared + 1}.`
					]
				: []),
			`The slowest link is the bottleneck (Flaschenhals): min(${shares.join(', ')}) = ${throughput} Mbit/s.`,
			`${size} MB are ${size * 8} Mbit: ${size * 8} / ${throughput} = ${seconds * 8} s.`
		]
	};
};

export const delayTypes: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		...classify('Which kind of delay (Verzögerung) is it?', types, [
			{
				text: 'A packet waits until the line is free.',
				answer: queueing,
				why: 'It depends on how much other traffic there is.'
			},
			{
				text: 'A signal needs time to get to the other end of a cable.',
				answer: propagation,
				why: 'In copper and fiber, signals cover about 200 km per millisecond.'
			},
			{
				text: 'All bits of a packet have to be put on the line, one after the other.',
				answer: transmission,
				why: 'It is the size of the packet divided by the data rate.'
			}
		]),
		{
			text: 'What determines how long it takes to put a packet on a line?',
			correct: ['The size of the packet', 'The data rate of the line'],
			wrong: ['The length of the line', 'The number of routers behind it'],
			why: 'The length only determines how long each bit travels.'
		}
	],
	medium: [
		...classify('Which kind of delay (Verzögerung) is it?', types, [
			{
				text: 'It is the largest one when a short message is sent over a satellite.',
				answer: propagation,
				why: 'A geostationary satellite is about 36,000 km away, so the signal needs more than 200 ms up and down.'
			},
			{
				text: 'A router checks the header of a packet and looks up the output.',
				answer: processing,
				why: 'This only takes microseconds in modern routers.'
			},
			{
				text: 'It can be halved by doubling the data rate, even on an empty line.',
				answer: transmission,
				why: 'Twice as many bits per second can be put on the line.'
			}
		]),
		{
			text: 'Which delays change from packet to packet, even if size and route stay the same?',
			correct: [queueing],
			wrong: [transmission, propagation],
			why: 'The queue depends on what others send at the moment. The other two only depend on packet and line.'
		}
	],
	hard: [
		{
			text: 'How does the waiting time in a queue behave when a line gets close to full load?',
			answer: 'It grows faster and faster',
			wrong: [
				'It grows evenly with the load',
				'It stays the same until the line is full',
				'It gets shorter, as packets follow closely'
			],
			why: 'The relationship isn’t linear (nichtlinear). Packets arrive irregularly, and near 100% load, the queue hardly ever gets empty.'
		},
		{
			text: 'Why do packets get lost in wired networks most of the time?',
			answer: 'The queue of a router is full',
			wrong: [
				'The cable is too long for the signal',
				'The checksum of the sender is wrong',
				'The destination has changed its address'
			],
			why: 'Broken devices and transmission errors are rare in comparison. Flow and congestion control try to prevent full queues.'
		},
		{
			text: 'A file is transferred at 80 Mbit/s for 1 s and then at 20 Mbit/s for 3 s. Which statements are true?',
			correct: [
				'The average throughput is 35 Mbit/s',
				'The instantaneous throughput at the end is 20 Mbit/s'
			],
			wrong: ['The average throughput is 50 Mbit/s', 'The file has 100 Mbit'],
			why: '80 + 3 · 20 = 140 Mbit in 4 s are 35 Mbit/s on average (durchschnittlicher Durchsatz).'
		}
	]
};
