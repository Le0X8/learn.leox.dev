import type { Attachment } from 'svelte/attachments';

/** From here on, the layout is the same for all windows. Also in app.html. */
const widest = 1280;
/** Windows are resized and phones are turned, so more than one width is kept. */
const keptWidths = 6;

const keyOf = (name: string) => `height:${location.pathname}:${name}`;

function save(key: string, value: string) {
	const width = String(Math.min(innerWidth, widest));
	try {
		const others = (localStorage.getItem(key) ?? '')
			.split(';')
			.filter((entry) => entry && entry.split(' ')[0] !== width);
		localStorage.setItem(key, [`${width} ${value}`, ...others.slice(0, keptWidths - 1)].join(';'));
	} catch {
		// Storage is full or blocked; the skeleton has a default size.
	}
}

function watch(
	element: HTMLElement,
	key: string,
	measure: () => string,
	evenAfterInput: boolean
): () => void {
	let last: string | undefined;
	const observer = new ResizeObserver(() => {
		const value = measure();
		if (value !== last) save(key, value);
		last = value;
	});
	observer.observe(element);
	const stop = () => observer.disconnect();
	if (!evenAfterInput)
		for (const type of ['pointerdown', 'keydown'])
			element.addEventListener(type, stop, { capture: true, once: true });
	return stop;
}

/**
 * Remembers how tall a part of the current page is, so that its skeleton has the same size on the next
 * visit, however the text wraps. app.html turns it into `--<name>-height` before the first paint.
 * Not a `Persisted` value, as it doesn't belong into backups.
 *
 * Changes are followed until the user does something in that part, as what they expand is closed on
 * the next visit. Use `evenAfterInput` for parts whose changes are saved.
 */
export const rememberHeight =
	(name: string, { evenAfterInput = false } = {}): Attachment<HTMLElement> =>
	(element) =>
		watch(
			element,
			keyOf(name),
			() => `${element.getBoundingClientRect().height}px`,
			evenAfterInput
		);

/** The same for the rows of a grid, as `--<name>-rows`. */
export const rememberRows =
	(name: string): Attachment<HTMLElement> =>
	(element) =>
		watch(element, `${keyOf(name)}-rows`, () => getComputedStyle(element).gridTemplateRows, true);

/** For parts that will look different on the next visit. */
export function forgetHeight(name: string) {
	try {
		localStorage.removeItem(keyOf(name));
	} catch {
		// Storage is blocked, so nothing was remembered either.
	}
}
