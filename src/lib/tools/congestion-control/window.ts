/** Congestion window of TCP, one value per round trip, in segments (MSS). */

export type Variant = 'Reno' | 'Tahoe';
export type Phase = 'slow start' | 'congestion avoidance' | 'fast recovery';
export type Loss = 'timeout' | 'three duplicate ACKs';

export interface State {
	window: number;
	threshold: number;
	phase: Phase;
}

/** A round without any loss. In fast recovery, all missing data is acknowledged. */
export function grow({ window, threshold, phase }: State): State {
	if (phase === 'fast recovery')
		return { window: threshold, threshold, phase: 'congestion avoidance' };
	if (phase === 'congestion avoidance') return { window: window + 1, threshold, phase };
	const next = Math.min(window * 2, threshold);
	return {
		window: next,
		threshold,
		phase: next === threshold ? 'congestion avoidance' : 'slow start'
	};
}

export function lose({ window }: State, loss: Loss, variant: Variant): State {
	const threshold = Math.floor(window / 2);
	return loss === 'three duplicate ACKs' && variant === 'Reno'
		? // The three duplicates show that three segments have left the network.
			{ window: threshold + 3, threshold, phase: 'fast recovery' }
		: { window: 1, threshold, phase: 'slow start' };
}

export interface Round extends State {
	/** Noticed at the end of this round. */
	loss?: Loss;
}

/**
 * Starts with a window of 1. Every loss happens once the window has grown to `at`;
 * `duplicates` more ACKs arrive one per round during fast recovery.
 */
export function simulate(
	threshold: number,
	losses: readonly { at: number; loss: Loss; duplicates: number }[],
	after: number
): Round[] {
	const rounds: Round[] = [{ window: 1, threshold, phase: 'slow start' }];
	const last = () => rounds[rounds.length - 1];
	for (const { at, loss, duplicates } of losses) {
		while (last().window < at) rounds.push(grow(last()));
		last().loss = loss;
		rounds.push(lose(last(), loss, 'Reno'));
		if (last().phase !== 'fast recovery') continue;
		for (let count = 0; count < duplicates; count++)
			rounds.push({ ...last(), window: last().window + 1 });
		rounds.push(grow(last()));
	}
	for (let count = 0; count < after; count++) rounds.push(grow(last()));
	return rounds;
}
