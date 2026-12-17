import {
	int,
	pick,
	shuffle,
	type AnswerFormat,
	type Generator,
	type Rng
} from '#lib/trainer/exercise.js';

/** Eight groups as numbers, or null if it isn't an address. Doesn't support embedded IPv4 addresses. */
export function parseIpv6(text: string): number[] | null {
	const halves = text.trim().toLowerCase().split('::');
	if (halves.length > 2) return null;
	const [left, right] = halves.map((half) => (half ? half.split(':') : []));
	const given = [...left, ...(right ?? [])];
	if (!given.every((group) => /^[0-9a-f]{1,4}$/.test(group))) return null;
	const missing = 8 - given.length;
	if (right ? missing < 1 : missing) return null;
	return [...left, ...Array<string>(missing).fill('0'), ...(right ?? [])].map((group) =>
		parseInt(group, 16)
	);
}

/** All 32 digits. */
export const longForm = (groups: readonly number[]) =>
	groups.map((group) => group.toString(16).padStart(4, '0')).join(':');

/** Without leading zeros, and with :: for the longest run of at least two zero groups. */
export function shortForm(groups: readonly number[]): string {
	let best = { start: 0, length: 1 };
	for (let start = 0; start < 8; start++) {
		let length = 0;
		while (groups[start + length] === 0) length++;
		if (length > best.length) best = { start, length };
	}
	const write = (part: readonly number[]) => part.map((group) => group.toString(16)).join(':');
	if (best.length < 2) return write(groups);
	return `${write(groups.slice(0, best.start))}::${write(groups.slice(best.start + best.length))}`;
}

const address: AnswerFormat = {
	control: 'text',
	help: 'Enter an IPv6 address, with groups of hexadecimal digits separated by colons.',
	normalize(input) {
		const text = input.trim().toLowerCase();
		return parseIpv6(text) ? text : null;
	}
};

/** Mostly groups with leading zeros, as these are what it is about. */
const randomGroup = (rng: Rng) => int(rng, 1, pick(rng, [0xf, 0xff, 0xfff, 0xffff]));

function randomAddress(rng: Rng, zeros: readonly number[]): number[] {
	const groups = Array.from({ length: 8 }, () => randomGroup(rng));
	groups[0] = 0x2001;
	groups[1] = 0xdb8;
	// Runs of zeros, with at least one other group in between.
	const gaps = 6 - zeros.reduce((sum, length) => sum + length, 0) - (zeros.length - 1);
	let position = 2 + int(rng, 0, gaps);
	for (const length of zeros) {
		groups.fill(0, position, position + length);
		position += length + 1;
	}
	return groups;
}

export const notation: Generator<'notation', never> = (rng, difficulty) => {
	const groups = randomAddress(
		rng,
		{
			easy: () => [int(rng, 2, 4)],
			medium: () => pick(rng, [[2], [3], [1, 2], [1, 3]]),
			hard: () =>
				shuffle(
					rng,
					pick(rng, [
						[1, 2],
						[1, 3],
						[2, 3]
					])
				)
		}[difficulty]()
	);
	const short = shortForm(groups);
	const long = longForm(groups);
	const shorten = difficulty !== 'medium';
	const answer = shorten ? short : long;
	return {
		question: shorten
			? 'Write this IPv6 address as short as possible.'
			: 'Write this IPv6 address in full, with all 32 digits.',
		given: [shorten ? long : short],
		fields: [
			{
				id: 'address',
				label: shorten ? 'Short form' : 'Full form',
				german: shorten ? 'Kurzschreibweise' : 'Ausführliche Schreibweise',
				format: address,
				answer,
				diagnose(wrong) {
					const other = parseIpv6(wrong);
					if (!other || longForm(other) !== long) return 'This is a different address.';
					return shorten
						? 'It is the same address, but can be shorter.'
						: 'It is the same address, but not in full: 8 groups with 4 digits each.';
				}
			}
		],
		explanation: shorten
			? [
					`Leave out zeros at the beginning of each group: ${groups.map((group) => group.toString(16)).join(':')}.`,
					`Replace the longest run of zero groups with :: → ${short}.`,
					'This is only possible once. Otherwise, nobody could tell how many groups belong to each ::.'
				]
			: [
					`There have to be 8 groups. ${short.split(/:+/).filter(Boolean).length} are given, so :: stands for ${8 - short.split(/:+/).filter(Boolean).length} groups of zeros.`,
					`Fill up every group to 4 digits with zeros on the left: ${long}.`
				]
	};
};
