/** Credentials as a file that is encrypted with a password, to set up the sync in another browser. */
import { parseCredentials, type Credentials } from './sync';

const app = 'zufaulzumlernen';
const type = 'token';
export const minPasswordLength = 8;

/** Makes guessing passwords slow. Stored in the file, so that it can be raised later. */
const iterations = 600_000;
const maxIterations = 10_000_000;

export interface Token {
	app: typeof app;
	type: typeof type;
	version: 1;
	iterations: number;
	/** Base64, like the following ones. */
	salt: string;
	iv: string;
	encrypted: string;
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
	const material = await crypto.subtle.importKey(
		'raw',
		// The same letters can be typed as different characters, depending on the device.
		new TextEncoder().encode(password.normalize('NFKC')),
		'PBKDF2',
		false,
		['deriveKey']
	);
	return crypto.subtle.deriveKey(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		material,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

export async function createToken(credentials: Credentials, password: string): Promise<Token> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const encrypted = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		await deriveKey(password, salt, iterations),
		new TextEncoder().encode(JSON.stringify(credentials))
	);
	return {
		app,
		type,
		version: 1,
		iterations,
		salt: toBase64(salt),
		iv: toBase64(iv),
		encrypted: toBase64(new Uint8Array(encrypted))
	};
}

/** Undefined for anything that isn't a token of this site, such as a normal export. */
export function parseToken(text: string): Token | undefined {
	try {
		const token = JSON.parse(text) as Partial<Token> | null;
		const valid =
			token?.app === app &&
			token.type === type &&
			token.version === 1 &&
			Number.isSafeInteger(token.iterations) &&
			token.iterations! > 0 &&
			token.iterations! <= maxIterations &&
			[token.salt, token.iv, token.encrypted].every((field) => typeof field === 'string');
		return valid ? (token as Token) : undefined;
	} catch {
		return undefined;
	}
}

/** Undefined if the password is wrong or the file is damaged, which can't be told apart. */
export async function openToken(token: Token, password: string): Promise<Credentials | undefined> {
	try {
		const key = await deriveKey(password, fromBase64(token.salt), token.iterations);
		const decrypted = await crypto.subtle.decrypt(
			{ name: 'AES-GCM', iv: fromBase64(token.iv) },
			key,
			fromBase64(token.encrypted)
		);
		return parseCredentials(JSON.parse(new TextDecoder().decode(decrypted)));
	} catch {
		return undefined;
	}
}
