import { memoryUrl, type Credentials } from './sync';

/** The message is meant for the user. */
export class BucketError extends Error {
	constructor(
		message: string,
		/** Of S3, if it sent one. */
		readonly code?: string
	) {
		super(message);
	}
}

const timeout = 30_000;

async function request(credentials: Credentials, method: 'GET' | 'PUT', body?: string) {
	// Most visitors never need it.
	const { AwsClient } = await import('aws4fetch');
	const { accessKeyId, secretAccessKey, region } = credentials;
	const client = new AwsClient({
		accessKeyId,
		secretAccessKey,
		service: 's3',
		region: region || undefined
	});
	// The signature is part of the address and the body is sent as plain text, so that no special
	// headers have to be allowed in the CORS settings of the bucket.
	const url = `${memoryUrl(credentials)}?X-Amz-Expires=300`;
	const signed = await client.sign(url, { method, aws: { signQuery: true } });
	try {
		return await fetch(signed.url, {
			method,
			body,
			cache: 'no-store',
			credentials: 'omit',
			referrerPolicy: 'no-referrer',
			signal: AbortSignal.timeout(timeout)
		});
	} catch {
		throw new BucketError(
			navigator.onLine
				? 'The bucket can’t be reached. Check the endpoint and the CORS settings of the bucket.'
				: 'You are offline.'
		);
	}
}

const messages: Partial<Record<string, string>> = {
	NoSuchBucket: 'There is no bucket with this name.',
	InvalidAccessKeyId: 'The access key doesn’t exist.',
	SignatureDoesNotMatch: 'The secret key or the region is wrong.',
	AuthorizationHeaderMalformed: 'The region is wrong.',
	AuthorizationQueryParametersError: 'The region is wrong.',
	RequestTimeTooSkewed: 'The clock of this device is wrong.',
	// Also the answer for a missing file if the key isn't allowed to list the bucket.
	AccessDenied:
		'Access denied. The key needs permission to read and write objects, and to list the bucket.'
};

async function errorFor(response: Response): Promise<BucketError> {
	const text = await response.text().catch(() => '');
	const code = /<Code>(\w+)<\/Code>/.exec(text)?.[1];
	const message =
		(code && messages[code]) ?? `The bucket answered with an error (${code ?? response.status}).`;
	return new BucketError(message, code);
}

/** Undefined if nothing has been uploaded yet. */
export async function readMemory(credentials: Credentials): Promise<string | undefined> {
	const response = await request(credentials, 'GET');
	if (response.ok) return response.text();
	const error = await errorFor(response);
	// A missing bucket has the same status as a missing file.
	if (response.status === 404 && error.code !== 'NoSuchBucket') return undefined;
	throw error;
}

export async function writeMemory(credentials: Credentials, content: string): Promise<void> {
	const response = await request(credentials, 'PUT', content);
	if (!response.ok) throw await errorFor(response);
}
