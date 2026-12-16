/** Marks this site's localStorage keys. */
export const storagePrefix = 'zzl:';

let loaded = $state(false);
/** Values created before the page was hydrated. */
const waiting: (() => void)[] = [];

/**
 * Prerendered HTML can't contain saved data, and hydration needs the same content as the HTML. So
 * all values start out as if nothing was saved, until the root layout calls `load` after mounting.
 * Show a skeleton while `ready` is false. Later, when navigating, it is always true.
 */
export const saved = {
	get ready(): boolean {
		return loaded;
	},
	load() {
		for (const update of waiting.splice(0)) update();
		loaded = true;
	}
};

/**
 * Reactive value mirrored to localStorage and kept in sync across tabs.
 * Reassign `current` to update it; mutations inside the value are not tracked.
 *
 * `parse` turns whatever was stored (possibly by an older version) into a valid value.
 */
export class Persisted<T> {
	#key: string;
	#value: T;

	constructor(key: string, parse: (stored: unknown) => T) {
		this.#key = storagePrefix + key;
		this.#value = $state.raw(parse(loaded ? read(this.#key) : undefined));
		if (typeof window === 'undefined') return;

		const update = () => (this.#value = parse(read(this.#key)));
		if (!loaded) waiting.push(update);
		window.addEventListener('storage', (event) => {
			if (event.key === this.#key || event.key === null) update();
		});
	}

	get current(): T {
		return this.#value;
	}

	set current(value: T) {
		this.#value = value;
		try {
			localStorage.setItem(this.#key, JSON.stringify(value));
		} catch {
			// Storage full or blocked: keep working for this session.
		}
	}
}

function read(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return undefined;
	}
}
