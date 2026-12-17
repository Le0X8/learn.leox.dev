import { expect, it } from 'vitest';
import { afterLoss, fullWindow, transmission } from './exercises';

/** Sends everything step by step instead of calculating it. */
function simulateGoBackN(total: number, window: number, lost: readonly number[]) {
	const dropped = new Set(lost);
	let expected = 0;
	let base = 0;
	let next = 0;
	let sent = 0;
	let lastBeforeTimeout = -1;
	while (base < total) {
		while (next < Math.min(total, base + window)) {
			sent++;
			if (dropped.has(next)) dropped.delete(next);
			else if (next === expected) expected++;
			next++;
			base = expected;
		}
		if (base < total) {
			if (lastBeforeTimeout < 0) lastBeforeTimeout = next - 1;
			next = base;
		}
	}
	return { sent, lastBeforeTimeout };
}

it('repeats what a simulated sender repeats', () => {
	for (const [total, window, lost] of [
		[9, 5, [3]],
		[9, 5, [7]],
		[14, 6, [2, 5]],
		[12, 7, [6, 11]]
	] as const) {
		const { last, repeated } = afterLoss(total, window, lost);
		const { sent, lastBeforeTimeout } = simulateGoBackN(total, window, lost);
		expect(last).toBe(lastBeforeTimeout);
		expect(total + repeated).toBe(sent);
	}
});

it('counts buffered packets without the lost ones', () => {
	expect(afterLoss(20, 6, [4]).early).toBe(5);
	expect(afterLoss(20, 6, [4, 7]).early).toBe(4);
});

it('fills the time until the first ACK with packets', () => {
	expect(transmission(1250, 10)).toBe(1000);
	expect(fullWindow(4000, 1000)).toBe(5);
	expect(fullWindow(4100, 1000)).toBe(6);
});
