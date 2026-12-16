import type { Attachment } from 'svelte/attachments';

/**
 * Remembers how tall a section of the home page is, so that its skeleton has the same size on the
 * next visit. Read in app.html. Not a `Persisted` value, as it doesn't belong into backups.
 */
export const rememberHeight =
	(section: 'today' | 'recent'): Attachment<HTMLElement> =>
	(element) => {
		try {
			localStorage.setItem(`height:${section}`, `${innerWidth} ${element.offsetHeight}`);
		} catch {
			// Storage is full or blocked; the skeleton has a default size.
		}
	};
