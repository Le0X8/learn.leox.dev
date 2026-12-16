import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Difficulty,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { number, yesNo } from '#lib/trainer/formats.js';
import {
	blockSize,
	broadcastOf,
	formatCidr,
	formatIp,
	maskOf,
	networkOf,
	parseIp,
	parsePrefix,
	usableHosts
} from './ipv4';

export const formats = {
	ip: {
		control: 'text',
		help: 'Enter four numbers from 0 to 255, like 192.168.1.0.',
		normalize(input) {
			const ip = parseIp(input);
			return ip === null ? null : formatIp(ip);
		}
	},
	prefix: {
		control: 'text',
		help: 'Enter a prefix length from /0 to /32.',
		normalize(input) {
			const prefix = parsePrefix(input);
			return prefix === null ? null : `/${prefix}`;
		}
	},
	cidr: {
		control: 'text',
		help: 'Enter an address and a prefix, like 10.0.0.0/8.',
		width: 18,
		normalize(input) {
			const [address, length, ...rest] = input.trim().split('/');
			const ip = parseIp(address);
			const prefix = parsePrefix(length ?? '');
			return ip === null || prefix === null || rest.length ? null : formatCidr(ip, prefix);
		}
	},
	number,
	yesNo
} satisfies Record<string, AnswerFormat>;

/** An address drawn in binary, coloured up to `prefix`. */
export interface BitRow {
	label: string;
	ip: number;
	prefix: number;
}

function randomPrefix(rng: Rng, difficulty: Difficulty): number {
	if (difficulty === 'easy') return pick(rng, [8, 16, 24]);
	if (difficulty === 'medium') return int(rng, 25, 30);
	let prefix: number;
	do prefix = int(rng, 9, 30);
	while (prefix % 8 === 0);
	return prefix;
}

/** Unicast address outside 0/8 and 127/8, also after flipping one of the first octet's two low bits. */
function randomIp(rng: Rng): number {
	const first = pick(rng, [10, 172, 192, int(rng, 4, 123), int(rng, 128, 223)]);
	return first * 2 ** 24 + int(rng, 0, 2 ** 24 - 1);
}

const count = (n: number) => n.toLocaleString('en-US');

/** "Magic number" method: where the block containing the address starts. */
function explainNetwork(ip: number, prefix: number): string {
	const network = networkOf(ip, prefix);
	if (prefix % 8 === 0)
		return `/${prefix} ends on an octet boundary: keep the first ${prefix / 8} octet${prefix === 8 ? '' : 's'} and set the rest to 0 → ${formatIp(network)}.`;
	const index = Math.floor(prefix / 8);
	const at = (value: number) => (value >>> (24 - 8 * index)) & 255;
	const step = 2 ** (8 - (prefix % 8));
	return `/${prefix} splits octet ${index + 1}. Its mask value is ${at(maskOf(prefix))}, so blocks start every 256 − ${at(maskOf(prefix))} = ${step}. The largest multiple of ${step} that is ≤ ${at(ip)} is ${at(network)} → ${formatIp(network)}.`;
}

type Kind =
	| 'prefix-to-mask'
	| 'mask-to-prefix'
	| 'host-count'
	| 'network-info'
	| 'address-range'
	| 'membership'
	| 'fit-hosts'
	| 'split'
	| 'allocate'
	| 'aggregate';

const generators: TrainerDefinition<Kind, BitRow[]>['generators'] = {
	'prefix-to-mask'(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const mask = maskOf(prefix);
		return {
			question: 'Write this prefix length as a dotted decimal subnet mask.',
			given: [`/${prefix}`],
			fields: [
				{
					id: 'mask',
					label: 'Subnet mask',
					german: 'Subnetzmaske',
					format: formats.ip,
					answer: formatIp(mask)
				}
			],
			solution: [{ label: 'Mask', ip: mask, prefix }],
			explanation: [
				`/${prefix} means ${prefix} one-bits followed by ${32 - prefix} zero-bits.`,
				prefix % 8 === 0
					? `That is ${prefix / 8} full octet${prefix === 8 ? '' : 's'} of 255, the rest is 0.`
					: `${Math.floor(prefix / 8)} full octets of 255, then ${prefix % 8} one-bit${prefix % 8 === 1 ? '' : 's'} in the next octet: 256 − ${2 ** (8 - (prefix % 8))} = ${256 - 2 ** (8 - (prefix % 8))}.`
			]
		};
	},

	'mask-to-prefix'(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const mask = maskOf(prefix);
		const rows = [{ label: 'Mask', ip: mask, prefix }];
		return {
			question: 'Write this subnet mask as a prefix length.',
			given: [formatIp(mask)],
			fields: [
				{
					id: 'prefix',
					label: 'Prefix length',
					german: 'Präfixlänge',
					format: formats.prefix,
					answer: `/${prefix}`
				}
			],
			hint: rows,
			solution: rows,
			explanation: [
				'The prefix length is the number of one-bits in the mask.',
				prefix % 8 === 0
					? `${prefix / 8} octet${prefix === 8 ? '' : 's'} of 255 × 8 bits = ${prefix}.`
					: `${Math.floor(prefix / 8)} × 8 bits from the 255 octets, plus ${prefix % 8} from ${256 - 2 ** (8 - (prefix % 8))} = ${prefix}.`
			]
		};
	},

	'host-count'(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const ip = networkOf(randomIp(rng), prefix);
		const hostBits = 32 - prefix;
		const rows = [{ label: 'Network', ip, prefix }];
		return {
			question: 'How many usable host addresses does this network have?',
			given: [formatCidr(ip, prefix)],
			fields: [
				{
					id: 'hosts',
					label: 'Usable hosts (2^n − 2 works too)',
					german: 'nutzbare Hostadressen',
					format: formats.number,
					answer: String(usableHosts(prefix)),
					diagnose: (wrong) =>
						wrong === String(blockSize(prefix))
							? 'That counts every address. The network and broadcast addresses cannot be assigned to hosts.'
							: undefined
				}
			],
			hint: rows,
			solution: rows,
			explanation: [
				`32 − ${prefix} = ${hostBits} host bits, so the block has 2^${hostBits} = ${count(blockSize(prefix))} addresses.`,
				`Subtract the network and broadcast address: ${count(usableHosts(prefix))}.`
			]
		};
	},

	'network-info'(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const ip = randomIp(rng);
		const network = networkOf(ip, prefix);
		const broadcast = broadcastOf(ip, prefix);
		return {
			question: 'Describe the network that contains this address.',
			given: [formatCidr(ip, prefix)],
			fields: [
				{
					id: 'network',
					label: 'Network address',
					german: 'Netzwerkadresse',
					format: formats.ip,
					answer: formatIp(network)
				},
				{
					id: 'broadcast',
					label: 'Broadcast address',
					german: 'Broadcastadresse',
					format: formats.ip,
					answer: formatIp(broadcast)
				},
				{
					id: 'size',
					label: 'Number of addresses (2^n works too)',
					german: 'Anzahl Adressen im Netzwerk',
					format: formats.number,
					answer: String(blockSize(prefix)),
					diagnose: (wrong) =>
						wrong === String(usableHosts(prefix))
							? 'Those are the usable hosts. The network and broadcast address count here.'
							: undefined
				}
			],
			hint: [{ label: 'Address', ip, prefix }],
			solution: [
				{ label: 'Address', ip, prefix },
				{ label: 'Network', ip: network, prefix },
				{ label: 'Broadcast', ip: broadcast, prefix }
			],
			explanation: [
				explainNetwork(ip, prefix),
				`Set all ${32 - prefix} host bits to 1 for the broadcast address: ${formatIp(broadcast)}.`,
				`${32 - prefix} host bits give 2^${32 - prefix} = ${count(blockSize(prefix))} addresses.`
			]
		};
	},

	'address-range'(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const ip = randomIp(rng);
		const network = networkOf(ip, prefix);
		const broadcast = broadcastOf(ip, prefix);
		return {
			question: 'A host has this address. Describe the subnet it belongs to.',
			given: [formatCidr(ip, prefix)],
			fields: [
				{
					id: 'network',
					label: 'Network address',
					german: 'Netzadresse',
					format: formats.ip,
					answer: formatIp(network)
				},
				{
					id: 'first',
					label: 'First usable host',
					german: 'erste Hostadresse',
					format: formats.ip,
					answer: formatIp(network + 1)
				},
				{
					id: 'last',
					label: 'Last usable host',
					german: 'letzte Hostadresse',
					format: formats.ip,
					answer: formatIp(broadcast - 1)
				},
				{
					id: 'broadcast',
					label: 'Broadcast address',
					german: 'Broadcast-Adresse',
					format: formats.ip,
					answer: formatIp(broadcast)
				}
			],
			hint: [{ label: 'Address', ip, prefix }],
			solution: [
				{ label: 'Address', ip, prefix },
				{ label: 'Network', ip: network, prefix },
				{ label: 'Broadcast', ip: broadcast, prefix }
			],
			explanation: [
				explainNetwork(ip, prefix),
				`Set all ${32 - prefix} host bits to 1 for the broadcast address: ${formatIp(broadcast)}.`,
				'Everything strictly between the two is usable for hosts.'
			]
		};
	},

	membership(rng, difficulty) {
		const prefix = randomPrefix(rng, difficulty);
		const host = randomIp(rng);
		const network = networkOf(host, prefix);
		const same = rng() < 0.5;
		// Stay close by when outside: flip one of the two lowest network bits.
		const otherNetwork = same ? network : (network ^ (blockSize(prefix) * pick(rng, [1, 2]))) >>> 0;
		let other: number;
		do other = otherNetwork + int(rng, 1, usableHosts(prefix));
		while (other === host);
		return {
			question: `Are these two addresses in the same /${prefix} subnet?`,
			given: [formatIp(host), formatIp(other)],
			fields: [
				{ id: 'same', label: 'Same subnet?', format: formats.yesNo, answer: same ? 'yes' : 'no' }
			],
			hint: [
				{ label: 'First', ip: host, prefix },
				{ label: 'Second', ip: other, prefix }
			],
			solution: [
				{ label: 'First', ip: host, prefix },
				{ label: 'Second', ip: other, prefix }
			],
			explanation: [
				`Two addresses share a subnet exactly when their first ${prefix} bits match.`,
				`First: ${explainNetwork(host, prefix)}`,
				`Second: ${explainNetwork(other, prefix)}`
			]
		};
	},

	'fit-hosts'(rng, difficulty) {
		const prefix =
			difficulty === 'easy'
				? int(rng, 24, 29)
				: difficulty === 'medium'
					? int(rng, 20, 29)
					: int(rng, 10, 23);
		const max = usableHosts(prefix);
		const min = usableHosts(prefix + 1) + 1;
		// Hard mode favours the edges, where forgetting the two reserved addresses matters.
		const hosts =
			difficulty === 'hard' && rng() < 0.5
				? pick(rng, [min, min + 1, max - 1, max])
				: int(rng, min, max);
		const hostBits = 32 - prefix;
		return {
			question: 'What is the longest prefix (smallest subnet) that still fits this many hosts?',
			given: [`${count(hosts)} hosts`],
			fields: [
				{
					id: 'prefix',
					label: 'Prefix length',
					german: 'Präfixlänge',
					format: formats.prefix,
					answer: `/${prefix}`,
					diagnose(wrong) {
						if (wrong === `/${prefix + 1}`)
							return `Too small: /${prefix + 1} has only ${count(min - 1)} usable addresses.`;
						if (wrong === `/${prefix - 1}`) return `That fits, but /${prefix} is enough.`;
					}
				}
			],
			solution: [{ label: 'Mask', ip: maskOf(prefix), prefix }],
			explanation: [
				`Network and broadcast address need room too: ${count(hosts)} + 2 = ${count(hosts + 2)} addresses.`,
				`The next power of two is 2^${hostBits} = ${count(2 ** hostBits)}, so ${hostBits} host bits: 32 − ${hostBits} = /${prefix}.`
			]
		};
	},

	split(rng, difficulty) {
		const base =
			difficulty === 'easy'
				? pick(rng, [8, 16, 24])
				: difficulty === 'medium'
					? int(rng, 24, 27)
					: int(rng, 9, 26);
		const bits = int(rng, 1, Math.min(difficulty === 'easy' ? 3 : 4, 30 - base));
		const total = 2 ** bits;
		const wanted = difficulty === 'easy' ? total : int(rng, total / 2 + 1, total);
		const prefix = base + bits;
		const network = networkOf(randomIp(rng), base);
		const nth = int(rng, 2, total);
		const subnet = network + (nth - 1) * blockSize(prefix);
		return {
			question: `Split this network into at least ${wanted} equal subnets, each as large as possible. Subnet 1 starts at the original network address.`,
			given: [formatCidr(network, base)],
			fields: [
				{
					id: 'prefix',
					label: 'New prefix length',
					german: 'neue Präfixlänge',
					format: formats.prefix,
					answer: `/${prefix}`
				},
				{
					id: 'subnet',
					label: `Network address of subnet ${nth}`,
					german: `Netzadresse von Subnetz ${nth}`,
					format: formats.ip,
					answer: formatIp(subnet)
				}
			],
			hint: [{ label: 'Network', ip: network, prefix: base }],
			solution: [
				{ label: 'Network', ip: network, prefix: base },
				{ label: `Subnet ${nth}`, ip: subnet, prefix }
			],
			explanation: [
				`${wanted} subnets need ${bits} extra bit${bits === 1 ? '' : 's'} (2^${bits} = ${total}), so /${base} becomes /${prefix}.`,
				`Each subnet spans 2^${32 - prefix} = ${count(blockSize(prefix))} addresses.`,
				`Subnet ${nth} starts ${nth - 1} block${nth === 2 ? '' : 's'} after ${formatIp(network)} → ${formatIp(subnet)}.`
			]
		};
	},

	allocate(rng, difficulty) {
		const [subnets, minBits, maxBits] = { easy: [3, 4, 7], medium: [4, 6, 11], hard: [7, 7, 12] }[
			difficulty
		];
		// Largest first, so that every block starts on a multiple of its size without gaps.
		const needed = Array.from({ length: subnets }, () => {
			const bits = int(rng, minBits, maxBits);
			return int(rng, 2 ** (bits - 1) + 1, 2 ** bits);
		}).sort((a, b) => b - a);
		const total = needed.reduce((sum, addresses) => sum + 2 ** bitsFor(addresses), 0);
		const base = 32 - bitsFor(total);
		const network = networkOf(randomIp(rng), base);
		const blocks = allocate(network, needed);
		const departments = shuffle(rng, departmentNames);
		return {
			question:
				'A company divides this address block among its departments, from top to bottom and without gaps. Give each the smallest block that fits. The needed addresses include the network and broadcast address.',
			given: [formatCidr(network, base)],
			tables: [
				{
					head: ['Department', 'Needed', 'Size', 'Range (CIDR)'],
					rows: blocks.map(({ ip, prefix }, index) => [
						departments[index],
						String(needed[index]),
						{
							id: `size-${index}`,
							label: `Size of ${departments[index]}`,
							format: formats.number,
							answer: String(blockSize(prefix))
						},
						{
							id: `range-${index}`,
							label: `Address range of ${departments[index]}`,
							format: formats.cidr,
							answer: formatCidr(ip, prefix)
						}
					])
				}
			],
			solution: blocks.map(({ ip, prefix }, index) => ({ label: departments[index], ip, prefix })),
			explanation: [
				'Round every need up to the next power of two. With n host bits the prefix is 32 − n.',
				...blocks.map(({ ip, prefix }, index) => {
					const size = blockSize(prefix);
					return `${departments[index]}: ${needed[index]} → 2^${32 - prefix} = ${size} addresses, so ${formatCidr(ip, prefix)}. The next subnet starts at ${formatIp(ip + size)}.`;
				})
			]
		};
	},

	aggregate(rng, difficulty) {
		const [prefix, child] =
			difficulty === 'easy'
				? pick(rng, [
						[8, 16],
						[16, 24]
					] as const)
				: difficulty === 'medium'
					? ([int(rng, 17, 23), 24] as const)
					: hardAggregate(rng);
		const network = networkOf(randomIp(rng), prefix);
		const half = blockSize(prefix) / 2;
		const inHalf = () => int(rng, 0, half / blockSize(child) - 1) * blockSize(child);
		// One network in each half of the block, so no longer prefix can cover both.
		const low = network + inHalf();
		const high = network + half + inHalf();
		const rows = [
			{ label: 'First', ip: low, prefix: child },
			{ label: 'Second', ip: high, prefix: child }
		];
		return {
			question: 'What is the smallest single CIDR block that contains both networks?',
			given: [formatCidr(low, child), formatCidr(high, child)],
			fields: [
				{
					id: 'block',
					label: 'Block in CIDR notation',
					german: 'CIDR-Notation',
					format: formats.cidr,
					answer: formatCidr(network, prefix)
				}
			],
			hint: rows,
			solution: [
				...rows.map((row) => ({ ...row, prefix })),
				{ label: 'Block', ip: network, prefix }
			],
			explanation: [
				`Compare both networks bit by bit: the first ${prefix} bits match, bit ${prefix + 1} differs.`,
				`Keep those ${prefix} bits and set the rest to 0 → ${formatCidr(network, prefix)}.`
			]
		};
	}
};

function hardAggregate(rng: Rng): readonly [number, number] {
	const prefix = int(rng, 9, 27);
	return [prefix, int(rng, prefix + 1, Math.min(prefix + 4, 30))];
}

const departmentNames = [
	'Sales',
	'Support',
	'Lab',
	'Guests',
	'Printers',
	'Cameras',
	'Servers',
	'Phones'
];

/** Host bits needed for this many addresses. */
function bitsFor(addresses: number): number {
	return Math.ceil(Math.log2(addresses));
}

/** Smallest fitting blocks, one directly after the other. `needed` must be in descending order. */
export function allocate(start: number, needed: readonly number[]) {
	let next = start;
	return needed.map((addresses) => {
		const block = { ip: next, prefix: 32 - bitsFor(addresses) };
		next += blockSize(block.prefix);
		return block;
	});
}

export const cidrTrainer: TrainerDefinition<Kind, BitRow[]> = {
	slug: 'cidr-trainer',
	kinds: {
		'prefix-to-mask': 'Prefix → subnet mask',
		'mask-to-prefix': 'Subnet mask → prefix',
		'host-count': 'Usable hosts',
		'network-info': 'Network, broadcast, size',
		'address-range': 'Network, broadcast, host range',
		membership: 'Same subnet?',
		'fit-hosts': 'Smallest subnet for n hosts',
		split: 'Split into subnets',
		allocate: 'Assign address ranges',
		aggregate: 'Aggregate networks'
	},
	kindsAddedLater: ['network-info', 'allocate'],
	difficulties: {
		easy: 'Whole octets: mostly /8, /16, /24',
		medium: 'Splits the last octet: mostly /25 to /30',
		hard: 'Splits any octet: /9 to /30'
	},
	targetSeconds: {
		'prefix-to-mask': 15,
		'mask-to-prefix': 15,
		'host-count': 20,
		'network-info': 45,
		'address-range': 60,
		membership: 20,
		'fit-hosts': 20,
		split: 45,
		allocate: 120,
		aggregate: 40
	},
	generators
};
