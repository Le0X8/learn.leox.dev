/** Measures working time: pause it while the page is hidden. */
export class Stopwatch {
	#elapsed = 0;
	#startedAt: number | null = null;
	#stopped = false;
	#clock: () => number;

	constructor(clock = () => performance.now()) {
		this.#clock = clock;
	}

	start() {
		if (!this.#stopped) this.#startedAt ??= this.#clock();
	}

	pause() {
		this.#elapsed = this.elapsed;
		this.#startedAt = null;
	}

	/** Final: later `start` calls are ignored. */
	stop() {
		this.pause();
		this.#stopped = true;
	}

	/** Milliseconds. Not reactive. */
	get elapsed(): number {
		return this.#elapsed + (this.#startedAt === null ? 0 : this.#clock() - this.#startedAt);
	}
}

/** "0:07", "12:30" */
export function formatDuration(milliseconds: number): string {
	const seconds = Math.floor(milliseconds / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
