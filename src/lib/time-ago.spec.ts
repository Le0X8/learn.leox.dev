import { expect, it } from 'vitest';
import { timeAgo } from './time-ago';

const minute = 60_000;

it.each([
	[0, 'just now'],
	[-5 * minute, 'just now'],
	[minute, '1 minute ago'],
	[59.9 * minute, '59 minutes ago'],
	[3 * 60 * minute, '3 hours ago'],
	[24 * 60 * minute, 'yesterday'],
	[15 * 24 * 60 * minute, '2 weeks ago']
])('formats %d ms as "%s"', (elapsed, expected) => {
	expect(timeAgo(1e12 - elapsed, 1e12)).toBe(expected);
});
