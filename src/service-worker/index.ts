/**
 * Makes the site work offline. All pages, tools and fonts are saved at the first visit, as they only
 * need about 3 MB. Saved data isn't affected: it is in localStorage.
 */
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';
import { version } from '$app/env';

const cacheName = `zufaulzumlernen-${version}`;
/** A slow connection shouldn't take longer than no connection. */
const patience = 3000;

/** English and German only need the Latin fonts. Offline, the system's font replaces the others. */
const isNeeded = (path: string) => !path.endsWith('.woff2') || /-latin-wght/.test(path);

self.addEventListener('install', (event) => {
	const files = immutable.map(({ path }) => path).filter(isNeeded);
	// These keep their address in every version, so the browser may still know an old one.
	const pages = [...assets, ...prerendered].map(({ path }) => path);
	event.waitUntil(
		caches
			.open(cacheName)
			.then((cache) =>
				cache.addAll([
					...files.map(absolute),
					...pages.map((path) => new Request(absolute(path), { cache: 'reload' }))
				])
			)
	);
});

const absolute = (path: string) => new URL(path, self.registration.scope).href;

/**
 * Only happens once no tab uses the last version anymore. Until then, its files stay, as open pages may
 * still load tools from them.
 */
self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((names) =>
				Promise.all(names.filter((name) => name !== cacheName).map((name) => caches.delete(name)))
			)
	);
});

/** The address is enough: scripts and fonts are requested with other headers than when they were saved. */
const findSaved = (url: string) => caches.match(url, { ignoreSearch: true, ignoreVary: true });

/** The current version if it comes soon, else the saved one. */
async function loadPage(request: Request): Promise<Response> {
	const saved = await findSaved(request.url);
	if (!saved) return fetch(request);
	const timeout = new Promise<Response>((resolve) => setTimeout(() => resolve(saved), patience));
	// Asks the server, as the browser may have kept an older version for a few minutes.
	const current = fetch(new Request(request, { cache: 'no-cache' })).catch(() => saved);
	return Promise.race([current, timeout]);
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	// Other origins, such as the user's bucket, are none of its business.
	if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
	if (request.mode === 'navigate') event.respondWith(loadPage(request));
	// File names change with their content, so a saved one is always right.
	else event.respondWith(findSaved(request.url).then((saved) => saved ?? fetch(request)));
});
