/** When the memory is uploaded to the user's bucket, and what happens to other versions there. */
import { createBackup, parseBackup, replaceMemory, type Backup } from './backup';
import { downloadJson } from './download';
import { memoryStats } from './memory-stats';
import { onSave, Persisted, privatePrefix, storagePrefix } from './persisted.svelte';
import { BucketError, readMemory, writeMemory } from './s3';
import {
	createUpload,
	decide,
	describeDevice,
	fingerprint,
	memoryUrl,
	parseCredentials,
	parseRemoteMemory,
	type Credentials,
	type RemoteMemory,
	type SyncState
} from './sync';

const interval = 5 * 60_000;
/** Saving often happens several times in a row. */
const saveDelay = 500;

const credentials = new Persisted<Credentials | null>(
	'credentials',
	(value) => parseCredentials(value) ?? null,
	privatePrefix
);

const deviceName = new Persisted<string>(
	'device',
	(value) => (typeof value === 'string' ? value : ''),
	privatePrefix
);

const lastSync = new Persisted<SyncState | null>(
	'sync',
	(value) => {
		const { id, at, fingerprint, exercises, pending } = (value ?? {}) as Partial<SyncState>;
		const valid =
			typeof id === 'string' && typeof at === 'string' && typeof fingerprint === 'string';
		return valid ? { id, at, fingerprint, exercises: Number(exercises) || 0, pending } : null;
	},
	privatePrefix
);

/** The version that lost the last time the user had to choose, in case it was a mistake. */
interface Replaced {
	/** Where it came from. */
	device: string;
	backup: Backup;
}

const replaced = new Persisted<Replaced | null>(
	'replaced',
	(value) => {
		const { device, backup } = (value ?? {}) as Partial<Replaced>;
		const parsed = parseBackup(JSON.stringify(backup ?? null));
		return typeof device === 'string' && parsed ? { device, backup: parsed } : null;
	},
	privatePrefix
);

export type SyncResult = 'uploaded' | 'unchanged' | 'conflict' | 'failed';

let running = $state.raw<Promise<SyncResult>>();
let error = $state<string>();
/** The memory differs from the last sync. */
let changed = $state(false);
let conflict = $state.raw<RemoteMemory>();
let now = $state(Date.now());
let lastAttempt = 0;

const device = () => deviceName.current || describeDevice(navigator.userAgent);

async function refreshChanged() {
	if (!credentials.current) return;
	const current = await fingerprint(createBackup(localStorage).data);
	changed = current !== lastSync.current?.fingerprint;
}

const remember = (id: string, fingerprint: string, data: Backup['data']) =>
	(lastSync.current = {
		id,
		fingerprint,
		at: new Date().toISOString(),
		exercises: memoryStats(data).exercises
	});

function keepReplaced(version: Replaced) {
	replaced.current = version;
	replaced.reload();
	// The storage may be too full for a second version. Then it becomes a file instead.
	if (replaced.current?.backup.exportedAt !== version.backup.exportedAt)
		downloadJson('zufaulzumlernen-replaced.json', version.backup);
}

async function run(target: Credentials): Promise<SyncResult> {
	const text = await readMemory(target);
	const remote = text === undefined ? undefined : parseRemoteMemory(text);
	if (text !== undefined && !remote)
		throw new BucketError(
			'The file in the bucket was not written by this version of the site, so it was left alone.'
		);

	// Read after the request, as another tab may have finished a sync in the meantime.
	lastSync.reload();
	const backup = createBackup(localStorage);
	const local = await fingerprint(backup.data);
	const remoteVersion = remote && {
		id: remote.upload.id,
		fingerprint: await fingerprint(remote.data)
	};
	switch (decide(remoteVersion, local, lastSync.current ?? undefined)) {
		case 'nothing':
			remember(remoteVersion!.id, local, backup.data);
			return 'unchanged';
		case 'ask':
			conflict = remote;
			return 'conflict';
		case 'upload': {
			const upload = createUpload(device());
			if (lastSync.current) lastSync.current = { ...lastSync.current, pending: upload.id };
			await writeMemory(target, JSON.stringify({ ...backup, upload }));
			remember(upload.id, local, backup.data);
			return 'uploaded';
		}
	}
}

async function attempt(target: Credentials): Promise<SyncResult> {
	lastAttempt = Date.now();
	try {
		// Tabs take turns, or else one would take the upload of the other for a foreign one.
		const result = await navigator.locks.request(`${privatePrefix}sync`, () => run(target));
		error = undefined;
		return result;
	} catch (reason) {
		error = reason instanceof BucketError ? reason.message : 'Something unexpected went wrong.';
		if (!(reason instanceof BucketError)) console.error(reason);
		return 'failed';
	} finally {
		running = undefined;
		now = Date.now();
		await refreshChanged();
	}
}

export const sync = {
	get credentials() {
		return credentials.current;
	},
	get device() {
		return device();
	},
	set device(name: string) {
		deviceName.current = name.trim();
	},
	get busy() {
		return running !== undefined;
	},
	/** Why the last sync failed. */
	get error() {
		return error;
	},
	get changed() {
		return changed;
	},
	/** Milliseconds; undefined if there was none yet. */
	get lastAt(): number | undefined {
		return lastSync.current ? Date.parse(lastSync.current.at) : undefined;
	},
	get now() {
		return now;
	},
	/** A version in the bucket that this browser hasn't seen. The user has to decide. */
	get conflict() {
		return conflict;
	},
	/** Exercises at the time of the last sync. */
	get syncedExercises(): number | undefined {
		return lastSync.current?.exercises;
	},
	get replaced() {
		return replaced.current;
	},

	/** Joins a sync that is already running. */
	sync(): Promise<SyncResult> {
		const target = credentials.current;
		if (!target) return Promise.resolve('unchanged');
		running ??= attempt(target);
		return running;
	},

	/** Saves the credentials and syncs. */
	async connect(next: Credentials): Promise<SyncResult> {
		await running;
		const previous = credentials.current;
		if (!previous || memoryUrl(previous) !== memoryUrl(next)) lastSync.current = null;
		conflict = undefined;
		credentials.current = next;
		return this.sync();
	},
	/** Forgets the credentials. Neither the memory here nor the one in the bucket changes. */
	disconnect() {
		credentials.current = null;
		lastSync.current = null;
		conflict = undefined;
		error = undefined;
	},

	/** Uploads the memory of this browser over the version from elsewhere. */
	async keepLocal(): Promise<SyncResult> {
		const remote = conflict;
		if (!remote) return 'unchanged';
		keepReplaced({ device: remote.upload.device, backup: remote });
		// Now it has been seen. If there is an even newer one, the user is asked again.
		remember(remote.upload.id, await fingerprint(remote.data), remote.data);
		conflict = undefined;
		return this.sync();
	},
	/** Replaces the memory of this browser. Throws if the browser refuses to save it. */
	async keepRemote() {
		const remote = conflict;
		if (!remote) return;
		keepReplaced({ device: 'this browser', backup: createBackup(localStorage) });
		replaceMemory(remote, localStorage);
		// Browsers only notify other tabs; this makes every Persisted value in this one reload too.
		window.dispatchEvent(new StorageEvent('storage'));
		remember(remote.upload.id, await fingerprint(remote.data), remote.data);
		conflict = undefined;
		await refreshChanged();
	},
	/** Asks again at the next sync. Nothing is uploaded until then. */
	postpone() {
		conflict = undefined;
	},

	/** Syncs now, and from then on every five minutes if something changed. Returns how to stop. */
	start(): () => void {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const refreshSoon = () => {
			clearTimeout(timer);
			timer = setTimeout(() => void refreshChanged(), saveDelay);
		};
		const isDue = () => !conflict && navigator.onLine && Date.now() - lastAttempt >= interval;
		const ticking = setInterval(() => {
			now = Date.now();
			if (changed && isDue()) void this.sync();
		}, 15_000);
		// Coming back, there may be something new from elsewhere.
		const onVisible = () => {
			now = Date.now();
			if (!document.hidden && isDue()) void this.sync();
		};
		// Uploads what was practiced offline, without waiting for the next interval.
		const onOnline = () => {
			if (!conflict && (changed || isDue())) void this.sync();
		};
		const onStorage = ({ key }: StorageEvent) => {
			if (!key || key.startsWith(storagePrefix) || key.startsWith(privatePrefix)) refreshSoon();
		};
		const stopListening = onSave(refreshSoon);
		document.addEventListener('visibilitychange', onVisible);
		window.addEventListener('storage', onStorage);
		window.addEventListener('online', onOnline);
		if (navigator.onLine) void this.sync();
		else refreshSoon();
		return () => {
			clearTimeout(timer);
			clearInterval(ticking);
			stopListening();
			document.removeEventListener('visibilitychange', onVisible);
			window.removeEventListener('storage', onStorage);
			window.removeEventListener('online', onOnline);
		};
	}
};
