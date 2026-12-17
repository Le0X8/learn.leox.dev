/**
 * Saves the memory (everything in a backup) as one file in an S3-like bucket. Pure functions and
 * types, see `sync.svelte.ts` for when it happens and `s3.ts` for the requests.
 */
import { parseBackup, type Backup } from './backup';

export interface Credentials {
	/** Without a slash at the end. The bucket is part of the path, not of the host. */
	endpoint: string;
	bucket: string;
	/** Empty to derive it from the endpoint. */
	region: string;
	accessKeyId: string;
	secretAccessKey: string;
}

/** The only file that is ever read or written. */
const filePath = 'zufaulzumlernen/memory.json';

export const memoryUrl = ({ endpoint, bucket }: Credentials) =>
	`${endpoint}/${encodeURIComponent(bucket)}/${filePath}`;

const isLocal = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);

/** Undefined if something is missing or wrong. Tolerates the bucket at the end of the endpoint. */
export function parseCredentials(value: unknown): Credentials | undefined {
	const fields = (value ?? {}) as Partial<Record<keyof Credentials, unknown>>;
	const text = (field: keyof Credentials) => {
		const content = fields[field];
		return typeof content === 'string' ? content.trim() : '';
	};
	const bucket = text('bucket');
	const accessKeyId = text('accessKeyId');
	const secretAccessKey = text('secretAccessKey');
	if (!bucket || bucket.includes('/') || !accessKeyId || !secretAccessKey) return undefined;

	const typed = text('endpoint');
	let url: URL;
	try {
		url = new URL(/^https?:\/\//.test(typed) ? typed : `https://${typed}`);
	} catch {
		return undefined;
	}
	// Browsers block unencrypted requests from encrypted pages, except to the same computer.
	if (url.protocol !== 'https:' && !isLocal(url.hostname)) return undefined;
	const path = url.pathname.replace(/\/+$/, '');
	return {
		endpoint: url.origin + (path.endsWith(`/${bucket}`) ? path.slice(0, -bucket.length - 1) : path),
		bucket,
		region: text('region'),
		accessKeyId,
		secretAccessKey
	};
}

/** Where and when a version was uploaded. */
export interface Upload {
	/** Random, to recognize a version. */
	id: string;
	/** ISO 8601 */
	at: string;
	device: string;
	timeZone: string;
}

/** A backup, so that the file can also be imported by hand. */
export type RemoteMemory = Backup & { upload: Upload };

export function parseRemoteMemory(text: string): RemoteMemory | undefined {
	const backup = parseBackup(text) as Partial<RemoteMemory> | null;
	const { id, at, device, timeZone } = (backup?.upload ?? {}) as Partial<Record<string, unknown>>;
	const valid =
		typeof id === 'string' &&
		typeof at === 'string' &&
		!Number.isNaN(Date.parse(at)) &&
		typeof device === 'string' &&
		typeof timeZone === 'string';
	return valid ? (backup as RemoteMemory) : undefined;
}

export const createUpload = (device: string): Upload => ({
	id: crypto.randomUUID(),
	at: new Date().toISOString(),
	device,
	timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
});

/** Independent of the order of keys. */
function canonical(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(canonical);
	if (typeof value !== 'object' || value === null) return value;
	return Object.fromEntries(
		Object.entries(value)
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.map(([key, entry]) => [key, canonical(entry)])
	);
}

/** Equal for equal memories. */
export async function fingerprint(data: Backup['data']): Promise<string> {
	const bytes = new TextEncoder().encode(JSON.stringify(canonical(data)));
	const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** What this browser knows about the bucket. */
export interface SyncState {
	/** The version that was uploaded or accepted here last. */
	id: string;
	/** ISO 8601, when that happened. */
	at: string;
	/** Of the memory at that time. */
	fingerprint: string;
	exercises: number;
	/** Upload without an answer yet. It may have arrived nevertheless. */
	pending?: string;
}

export type Decision = 'nothing' | 'upload' | 'ask';

/** Never overwrites a version that this browser hasn't seen. */
export function decide(
	remote: { id: string; fingerprint: string } | undefined,
	local: string,
	state: Pick<SyncState, 'id' | 'pending'> | undefined
): Decision {
	if (!remote) return 'upload';
	if (remote.fingerprint === local) return 'nothing';
	return remote.id === state?.id || remote.id === state?.pending ? 'upload' : 'ask';
}

/** First guess for the name of this device, such as: Firefox on Linux */
export function describeDevice(userAgent: string): string {
	const find = (names: readonly (readonly [RegExp, string])[], fallback: string) =>
		names.find(([pattern]) => pattern.test(userAgent))?.[1] ?? fallback;
	// Most browsers also claim to be others, so the order matters.
	const browser = find(
		[
			[/Edg/, 'Edge'],
			[/OPR\//, 'Opera'],
			[/Firefox|FxiOS/, 'Firefox'],
			[/Chrome|CriOS/, 'Chrome'],
			[/Safari/, 'Safari']
		],
		'Browser'
	);
	const system = find(
		[
			[/Android/, 'Android'],
			[/iPhone/, 'iPhone'],
			[/iPad/, 'iPad'],
			[/Windows/, 'Windows'],
			[/Mac OS X/, 'Mac'],
			[/CrOS/, 'ChromeOS'],
			[/Linux/, 'Linux']
		],
		'unknown device'
	);
	return `${browser} on ${system}`;
}
