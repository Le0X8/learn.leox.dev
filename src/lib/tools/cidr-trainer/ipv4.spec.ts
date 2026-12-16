import { describe, expect, it } from 'vitest';
import {
	broadcastOf,
	formatIp,
	maskOf,
	networkOf,
	octetBits,
	parseIp,
	parsePrefix,
	usableHosts
} from './ipv4';

const ip = (text: string) => parseIp(text)!;

describe('ipv4', () => {
	it('round-trips addresses, including those above 2^31', () => {
		for (const text of ['0.0.0.0', '10.1.2.3', '192.168.178.1', '255.255.255.255'])
			expect(formatIp(ip(text))).toBe(text);
	});

	it('rejects malformed addresses', () => {
		for (const text of ['', '1.2.3', '1.2.3.4.5', '1.2.3.256', '1.2.3.04', '1.2.3.-1', 'a.b.c.d'])
			expect(parseIp(text)).toBeNull();
	});

	it('parses prefixes with and without slash', () => {
		expect(parsePrefix('/26')).toBe(26);
		expect(parsePrefix(' 8 ')).toBe(8);
		expect(parsePrefix('33')).toBeNull();
		expect(parsePrefix('255.0.0.0')).toBeNull();
	});

	it('computes masks', () => {
		expect(formatIp(maskOf(0))).toBe('0.0.0.0');
		expect(formatIp(maskOf(20))).toBe('255.255.240.0');
		expect(formatIp(maskOf(26))).toBe('255.255.255.192');
		expect(formatIp(maskOf(32))).toBe('255.255.255.255');
	});

	it('computes network and broadcast addresses', () => {
		expect(formatIp(networkOf(ip('192.168.1.77'), 26))).toBe('192.168.1.64');
		expect(formatIp(broadcastOf(ip('192.168.1.77'), 26))).toBe('192.168.1.127');
		expect(formatIp(networkOf(ip('172.16.45.9'), 20))).toBe('172.16.32.0');
		expect(formatIp(broadcastOf(ip('172.16.45.9'), 20))).toBe('172.16.47.255');
	});

	it('counts usable hosts', () => {
		expect(usableHosts(24)).toBe(254);
		expect(usableHosts(30)).toBe(2);
	});

	it('splits bits into octets', () => {
		expect(octetBits(ip('192.0.2.1'))).toEqual(['11000000', '00000000', '00000010', '00000001']);
	});
});
