import { expect, it } from 'vitest';
import { parseIp } from '../cidr-trainer/ipv4';
import { samples } from '#lib/trainer/testing.js';
import { routerTrainer } from './exercises';
import { firstMatch, lookup } from './forwarding';

const ip = (text: string) => parseIp(text)!;

it('prefers the longest prefix, whatever the order', () => {
	const routes = [
		{ ip: 0, prefix: 0, link: 1 },
		{ ip: ip('60.5.8.0'), prefix: 21, link: 2 },
		{ ip: ip('60.0.0.0'), prefix: 8, link: 3 }
	];
	const link = (address: string) => lookup(routes, ip(address)).link;
	expect(link('60.5.15.1')).toBe(2);
	expect(link('60.5.16.1')).toBe(3);
	expect(link('61.5.8.1')).toBe(1);
});

it('applies the first rule that fits in all fields', () => {
	const rules = [
		{ match: { source: 'a', port: 22 }, action: 'x' },
		{ match: { destination: 'b' }, action: 'y' },
		{ match: {}, action: 'z' }
	];
	expect(firstMatch(rules, { source: 'a', destination: 'b', port: 22 })).toBe(0);
	expect(firstMatch(rules, { source: 'a', destination: 'b', port: 80 })).toBe(1);
	expect(firstMatch(rules, { source: 'a', destination: 'c', port: 80 })).toBe(2);
});

it('asks about different addresses', () => {
	for (const exercise of samples(routerTrainer, 'lookup', 'hard'))
		expect(exercise.tables![0].rows.length).toBe(4);
});
