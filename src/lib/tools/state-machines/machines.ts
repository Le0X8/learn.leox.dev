/** Shift registers, pattern detectors and counters. */

/** The new bit enters on the left. */
export const shiftRight = (word: string, input: string) => input + word.slice(0, -1);
/** The new bit enters on the right. */
export const shiftLeft = (word: string, input: string) => word.slice(1) + input;

/** How much of the pattern the last bits match, after another bit. This is the state of the machine. */
export function nextMatch(pattern: string, matched: number, bit: string): number {
	const seen = pattern.slice(0, matched) + bit;
	for (let length = Math.min(seen.length, pattern.length); length; length--)
		if (seen.endsWith(pattern.slice(0, length))) return length;
	return 0;
}

export interface CounterInput {
	enable: number;
	down: number;
	reset: number;
}

export function count(
	value: number,
	{ enable, down, reset }: CounterInput,
	max: number,
	/** Whether it starts again at the other end. */
	wraps: boolean
): number {
	if (reset) return 0;
	if (!enable) return value;
	const next = value + (down ? -1 : 1);
	if (next >= 0 && next <= max) return next;
	return wraps ? (down ? max : 0) : value;
}
