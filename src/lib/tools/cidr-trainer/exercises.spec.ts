import { describe, expect, it } from 'vitest';
import { check, fieldsOf, generate, levels } from '#lib/trainer/exercise.js';
import { answersOf, samples } from '#lib/trainer/testing.js';
import { allocate, cidrTrainer, formats } from './exercises';
import { broadcastOf, formatCidr, networkOf, parseIp, usableHosts } from './ipv4';

const cidr = (text: string) => {
	const [ip, prefix] = text.split('/');
	return { ip: parseIp(ip)!, prefix: Number(prefix) };
};

describe.each(levels)('%s exercises', (level) => {
	it('membership: answer matches the first bits', () => {
		const seen = new Set<string>();
		for (const exercise of samples(cidrTrainer, 'membership', level)) {
			const [a, b] = exercise.hint!;
			const same = networkOf(a.ip, a.prefix) === networkOf(b.ip, b.prefix);
			expect(answersOf(exercise).same).toBe(same ? 'yes' : 'no');
			expect(a.ip).not.toBe(b.ip);
			seen.add(answersOf(exercise).same);
		}
		expect(seen.size).toBe(2);
	});

	it('fit-hosts: the prefix is the longest that fits', () => {
		for (const exercise of samples(cidrTrainer, 'fit-hosts', level)) {
			const hosts = Number(exercise.given![0].replace(/\D/g, ''));
			const { prefix } = cidr(answersOf(exercise).prefix);
			expect(usableHosts(prefix)).toBeGreaterThanOrEqual(hosts);
			expect(usableHosts(prefix + 1)).toBeLessThan(hosts);
		}
	});

	it('split: the subnet is aligned and inside the original network', () => {
		for (const exercise of samples(cidrTrainer, 'split', level)) {
			const base = cidr(exercise.given![0]);
			const { prefix, subnet } = answersOf(exercise);
			const start = parseIp(subnet)!;
			const length = cidr(prefix).prefix;
			expect(length).toBeLessThanOrEqual(30);
			expect(networkOf(start, length)).toBe(start);
			expect(networkOf(start, base.prefix)).toBe(base.ip);
		}
	});

	it('aggregate: the block covers both networks and nothing smaller does', () => {
		for (const exercise of samples(cidrTrainer, 'aggregate', level)) {
			const [a, b] = exercise.given!.map(cidr);
			const block = cidr(answersOf(exercise).block);
			for (const { ip, prefix } of [a, b]) {
				expect(networkOf(ip, block.prefix)).toBe(block.ip);
				expect(broadcastOf(ip, prefix)).toBeLessThanOrEqual(broadcastOf(block.ip, block.prefix));
			}
			expect(networkOf(a.ip, block.prefix + 1)).not.toBe(networkOf(b.ip, block.prefix + 1));
		}
	});
});

it('allocate: rounds up to powers of two and leaves no gaps', () => {
	const blocks = allocate(parseIp('10.32.0.0')!, [1000, 500, 200, 130]);
	expect(blocks.map(({ ip, prefix }) => formatCidr(ip, prefix))).toEqual([
		'10.32.0.0/22',
		'10.32.4.0/23',
		'10.32.6.0/24',
		'10.32.7.0/24'
	]);
});

it.each(levels)('allocate (%s): blocks are aligned, gapless and inside the given one', (level) => {
	for (const exercise of samples(cidrTrainer, 'allocate', level)) {
		const base = cidr(exercise.given![0]);
		let next = base.ip;
		for (const { ip, prefix } of exercise.solution!) {
			expect(ip).toBe(next);
			expect(networkOf(ip, prefix)).toBe(ip);
			next = broadcastOf(ip, prefix) + 1;
		}
		expect(next - 1).toBeLessThanOrEqual(broadcastOf(base.ip, base.prefix));
	}
});

describe('answer parsing', () => {
	it('accepts equivalent notations', () => {
		expect(formats.prefix.normalize('26')).toBe('/26');
		expect(formats.cidr.normalize(' 10.0.0.0/8 ')).toBe('10.0.0.0/8');
		for (const text of ['65534', '65,534', '65.534', '2^16 - 2', '2**16-2'])
			expect(formats.number.normalize(text)).toBe('65534');
	});

	it('treats unparseable input as malformed rather than wrong', () => {
		const field = { id: 'x', label: 'x', format: formats.ip, answer: '10.0.0.0' };
		expect(check(field, '').status).toBe('malformed');
		expect(check(field, '10.0.0').status).toBe('malformed');
		expect(check(field, '10.0.0.1').status).toBe('wrong');
		expect(formats.cidr.normalize('10.0.0.0')).toBeNull();
		expect(formats.cidr.normalize('10.0.0.0/8/8')).toBeNull();
	});

	it('explains typical mistakes', () => {
		const [field] = fieldsOf(generate(cidrTrainer, 'host-count', 'easy', () => 0.99));
		expect(field.answer).toBe('254');
		expect(check(field, '256')).toMatchObject({
			status: 'wrong',
			note: expect.stringContaining('broadcast') as string
		});
	});
});
