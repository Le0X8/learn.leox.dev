/** Digital signals over time, drawn by `Waveform.svelte`. */
export interface WaveformFigure {
	signals: {
		name: string;
		/** One character per slot, `0` or `1`. */
		levels: string;
	}[];
	/** Nanoseconds per slot. */
	step: number;
	/** Nanoseconds between the labels of the time axis. */
	labels: number;
	/** Times that are asked for. */
	marks?: number[];
}

/** Start and end of every stretch in which the signal is 1, in slots. */
export function pulsesOf(levels: string): { start: number; end: number }[] {
	return [...levels.matchAll(/1+/g)].map(({ index, 0: text }) => ({
		start: index,
		end: index + text.length
	}));
}
