/** Marks this site's localStorage keys. */
export const storagePrefix = 'zzl:';

/** Marks what belongs to this browser only, such as credentials. Never part of exports or uploads. */
export const privatePrefix = 'zzl-private:';

let saveListeners: readonly (() => void)[] = [];

/** Calls the listener whenever something is saved here. Returns a function that stops it. */
export function onSave(listener: () => void) {
	saveListeners = [...saveListeners, listener];
	return () => {
		saveListeners = saveListeners.filter((other) => other !== listener);
	};
}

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
	#parse: (stored: unknown) => T;

	constructor(key: string, parse: (stored: unknown) => T, prefix = storagePrefix) {
		this.#key = prefix + key;
		this.#parse = parse;
		this.#value = $state.raw(parse(loaded ? read(this.#key) : undefined));
		if (typeof window === 'undefined') return;

		const update = () => this.reload();
		if (!loaded) waiting.push(update);
		window.addEventListener('storage', (event) => {
			if (event.key === this.#key || event.key === null) update();
		});
	}

	/** Other tabs announce their changes with a delay; this doesn't wait for it. */
	reload() {
		this.#value = this.#parse(read(this.#key));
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
		for (const listener of saveListeners) listener();
	}
}

function read(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return undefined;
	}
}
