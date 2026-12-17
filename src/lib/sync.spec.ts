import { describe, expect, it } from 'vitest';
import {
	createUpload,
	decide,
	describeDevice,
	fingerprint,
	memoryUrl,
	parseCredentials,
	parseRemoteMemory
} from './sync';

const valid = {
	endpoint: 'https://s3.example.org',
	bucket: 'notes',
	region: '',
	accessKeyId: 'key',
	secretAccessKey: 'secret'
};

describe('credentials', () => {
	it.each([
		['https://s3.example.org', 'https://s3.example.org/notes/zufaulzumlernen/memory.json'],
		[' s3.example.org/ ', 'https://s3.example.org/notes/zufaulzumlernen/memory.json'],
		['https://s3.example.org/notes', 'https://s3.example.org/notes/zufaulzumlernen/memory.json'],
		['https://example.org/s3/', 'https://example.org/s3/notes/zufaulzumlernen/memory.json'],
		['http://localhost:9000', 'http://localhost:9000/notes/zufaulzumlernen/memory.json']
	])('accepts the endpoint %s', (endpoint, url) => {
		expect(memoryUrl(parseCredentials({ ...valid, endpoint })!)).toBe(url);
	});

	it.each([
		{ endpoint: '' },
		{ endpoint: 'http://s3.example.org' },
		{ endpoint: 'https://' },
		{ bucket: ' ' },
		{ bucket: 'a/b' },
		{ accessKeyId: '' },
		{ secretAccessKey: undefined }
	])('rejects %o', (changes) => {
		expect(parseCredentials({ ...valid, ...changes })).toBeUndefined();
	});
});

it('only asks about versions it has not seen', () => {
	const remote = { id: 'new', fingerprint: 'a' };
	expect(decide(undefined, 'b', undefined)).toBe('upload');
	expect(decide(remote, 'a', undefined)).toBe('nothing');
	expect(decide(remote, 'b', undefined)).toBe('ask');
	expect(decide(remote, 'b', { id: 'old' })).toBe('ask');
	expect(decide(remote, 'b', { id: 'new' })).toBe('upload');
	expect(decide(remote, 'b', { id: 'old', pending: 'new' })).toBe('upload');
});

it('compares memories by content', async () => {
	const a = await fingerprint({ x: { b: 1, a: [1, 2] }, y: null });
	expect(await fingerprint({ y: null, x: { a: [1, 2], b: 1 } })).toBe(a);
	expect(await fingerprint({ y: null, x: { a: [2, 1], b: 1 } })).not.toBe(a);
});

it('only reads files of this site', () => {
	const backup = { app: 'zufaulzumlernen', version: 1, exportedAt: '2027-01-01', data: {} };
	const upload = createUpload('Laptop');
	expect(parseRemoteMemory(JSON.stringify({ ...backup, upload }))?.upload).toEqual(upload);
	expect(parseRemoteMemory(JSON.stringify(backup))).toBeUndefined();
	expect(parseRemoteMemory(JSON.stringify({ ...backup, version: 2, upload }))).toBeUndefined();
	expect(parseRemoteMemory('<html>')).toBeUndefined();
});

it.each([
	['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox on Linux'],
	[
		'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
		'Chrome on Android'
	],
	[
		'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605 Version/19.0 Mobile Safari/604.1',
		'Safari on iPhone'
	],
	['curl', 'Browser on unknown device']
])('describes %s', (userAgent, name) => {
	expect(describeDevice(userAgent)).toBe(name);
});
