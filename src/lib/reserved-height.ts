import type { Attachment } from 'svelte/attachments';

/**
 * Remembers how tall a part of the current page is, so that its skeleton has the same size on the next
 * visit, however the text wraps. app.html turns it into `--<name>-height` before the first paint.
 * Not a `Persisted` value, as it doesn't belong into backups.
 */
export const rememberHeight =
	(name: string): Attachment<HTMLElement> =>
	(element) => {
		try {
			const { height } = element.getBoundingClientRect();
			localStorage.setItem(`height:${location.pathname}:${name}`, `${innerWidth} ${height}`);
		} catch {
			// Storage is full or blocked; the skeleton has a default size.
		}
	};
