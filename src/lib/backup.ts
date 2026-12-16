import { storagePrefix } from './persisted.svelte';

const app = 'zufaulzumlernen';

export interface Backup {
	app: typeof app;
	version: 1;
	exportedAt: string;
	/** Stored values by key, without the storage prefix. */
	data: Record<string, unknown>;
}

/** Everything the site has saved: favorites plus settings and progress of all tools. */
export function createBackup(storage: Storage, now = new Date()): Backup {
	const data: Record<string, unknown> = {};
	for (let index = 0; index < storage.length; index++) {
		const key = storage.key(index)!;
		if (!key.startsWith(storagePrefix)) continue;
		try {
			data[key.slice(storagePrefix.length)] = JSON.parse(storage.getItem(key)!);
		} catch {
			// Not written by this app; the app ignores it too.
		}
	}
	return { app, version: 1, exportedAt: now.toISOString(), data };
}

/**
 * Returns null for anything that isn't a backup of this site.
 * The values inside are not checked here: each `Persisted` validates its own on load.
 */
export function parseBackup(text: string): Backup | null {
	try {
		const backup = JSON.parse(text) as Partial<Backup> | null;
		const valid =
			backup?.app === app &&
			backup.version === 1 &&
			!Number.isNaN(Date.parse(backup.exportedAt ?? '')) &&
			typeof backup.data === 'object' &&
			backup.data !== null &&
			!Array.isArray(backup.data);
		return valid ? (backup as Backup) : null;
	} catch {
		return null;
	}
}

/** Overwrites every value contained in the backup; anything else stays untouched. */
export function restoreBackup(backup: Backup, storage: Storage) {
	for (const [key, value] of Object.entries(backup.data))
		storage.setItem(storagePrefix + key, JSON.stringify(value));
}
