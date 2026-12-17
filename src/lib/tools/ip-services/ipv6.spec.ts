import { expect, it } from 'vitest';
import { longForm, parseIpv6, shortForm } from './ipv6';

it('shortens the longest run of zeros only', () => {
	const short = (text: string) => shortForm(parseIpv6(text)!);
	expect(short('2001:0db8:0000:004a:0000:0000:0000:0c01')).toBe('2001:db8:0:4a::c01');
	expect(short('2001:db8:0:1:2:3:4:5')).toBe('2001:db8:0:1:2:3:4:5');
	expect(short('0:0:0:0:0:0:0:1')).toBe('::1');
	expect(short('fd00:0:0:0:0:0:0:0')).toBe('fd00::');
});

it('reads both forms', () => {
	expect(longForm(parseIpv6('fd00::7:0')!)).toBe('fd00:0000:0000:0000:0000:0000:0007:0000');
	for (const text of [
		'1::2::3',
		'1:2:3',
		'1:2:3:4:5:6:7:8:9',
		'12345::',
		'1:2:3:4:5:6:7::8',
		'g::'
	])
		expect(parseIpv6(text)).toBeNull();
});
