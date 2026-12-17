/** Latches and flip-flops, one step at a time. */

export const srLatch = (q: number, s: number, r: number) =>
	s && r
		? { q: 0, inverse: 0 }
		: s
			? { q: 1, inverse: 0 }
			: r
				? { q: 0, inverse: 1 }
				: { q, inverse: 1 - q };

/** After a rising edge. */
export const jkFlipFlop = (q: number, j: number, k: number) => (j ? (k ? 1 - q : 1) : k ? 0 : q);

export type Storage = 'latch' | 'rising' | 'falling';

/**
 * Output in every slot, for an input that only changes while the clock stays the same. The latch is
 * transparent while the clock is 1.
 */
export function outputOf(kind: Storage, clock: string, data: string, start: number): string {
	let q = String(start);
	return [...clock]
		.map((level, slot) => {
			const before = slot ? clock[slot - 1] : level;
			const stores =
				kind === 'latch'
					? level === '1'
					: before !== level && level === (kind === 'rising' ? '1' : '0');
			if (stores) q = data[slot];
			return q;
		})
		.join('');
}
