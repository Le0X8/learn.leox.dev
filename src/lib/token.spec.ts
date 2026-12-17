import { expect, it } from 'vitest';
import { createToken, openToken, parseToken } from './token';

const credentials = {
	endpoint: 'https://s3.example.org',
	bucket: 'notes',
	region: 'auto',
	accessKeyId: 'the-key-id',
	secretAccessKey: 'the-secret-ü'
};

it('only reveals the credentials with the right password', async () => {
	const text = JSON.stringify(await createToken(credentials, 'correct horse'));
	for (const value of Object.values(credentials)) expect(text).not.toContain(value);
	const token = parseToken(text)!;
	expect(await openToken(token, 'correct horse')).toEqual(credentials);
	expect(await openToken(token, 'wrong horse')).toBeUndefined();
	expect(await openToken({ ...token, salt: '!' }, 'correct horse')).toBeUndefined();
});

it('is different every time', async () => {
	const [a, b] = [await createToken(credentials, 'x'), await createToken(credentials, 'x')];
	expect(a.encrypted).not.toBe(b.encrypted);
	expect(a.salt).not.toBe(b.salt);
});

it.each(['', 'null', '{"app":"zufaulzumlernen","version":1,"exportedAt":"2027-01-01","data":{}}'])(
	'does not take %s for a token',
	(text) => {
		expect(parseToken(text)).toBeUndefined();
	}
);
