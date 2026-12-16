import { int, shuffle, type Rng } from '#lib/trainer/exercise.js';

interface Member {
	type: string;
	name: string;
	/** In bytes. Also the alignment, as usual on 64-bit systems. */
	size: number;
}

const members: Member[] = [
	{ type: 'uint8_t', name: 'version', size: 1 },
	{ type: 'uint8_t', name: 'flags', size: 1 },
	{ type: 'uint16_t', name: 'sensor', size: 2 },
	{ type: 'uint16_t', name: 'checksum', size: 2 },
	{ type: 'uint32_t', name: 'time', size: 4 },
	{ type: 'uint32_t', name: 'room', size: 4 }
];

/** Three to four fields with at least two different sizes. */
export function randomStruct(rng: Rng): Member[] {
	const picked = shuffle(rng, members).slice(0, int(rng, 3, 4));
	return picked.some(({ size }) => size !== picked[0].size) ? picked : randomStruct(rng);
}

const alignTo = (offset: number, size: number) => Math.ceil(offset / size) * size;

/** Offset of every field and the size of the struct. */
export function layout(struct: readonly Member[], packed: boolean) {
	let end = 0;
	const offsets = struct.map(({ size }) => {
		const offset = packed ? end : alignTo(end, size);
		end = offset + size;
		return offset;
	});
	const alignment = packed ? 1 : Math.max(...struct.map(({ size }) => size));
	return { offsets, size: alignTo(end, alignment) };
}

export function structCode(struct: readonly Member[], packed: boolean): string {
	return [
		...(packed ? ['#pragma pack(push, 1)'] : []),
		'struct reading {',
		...struct.map(({ type, name }) => `    ${type} ${name};`),
		'};',
		...(packed ? ['#pragma pack(pop)'] : [])
	].join('\n');
}

/** Three different plausible numbers besides the answer, preferring the given ones. */
export function wrongNumbers(
	answer: number,
	preferred: readonly number[]
): [string, string, string] {
	const nearby = [answer + 1, answer + 2, answer + 4, answer + 8];
	const candidates = new Set([...preferred, ...nearby]);
	candidates.delete(answer);
	const [a, b, c] = candidates;
	return [String(a), String(b), String(c)];
}
