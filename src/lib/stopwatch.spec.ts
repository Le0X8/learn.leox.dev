import { expect, it } from 'vitest';
import { formatDuration, Stopwatch } from './stopwatch';

it('only counts time between start and pause, and nothing after stop', () => {
	let now = 100;
	const stopwatch = new Stopwatch(() => now);
	const wait = (ms: number) => (now += ms);

	wait(50);
	expect(stopwatch.elapsed).toBe(0);
	stopwatch.start();
	wait(10);
	stopwatch.start();
	wait(10);
	expect(stopwatch.elapsed).toBe(20);
	stopwatch.pause();
	wait(1000);
	stopwatch.start();
	wait(5);
	stopwatch.stop();
	wait(1000);
	stopwatch.start();
	wait(1000);
	expect(stopwatch.elapsed).toBe(25);
});

it('formats durations', () => {
	expect([0, 7_900, 60_000, 750_000].map(formatDuration)).toEqual([
		'0:00',
		'0:07',
		'1:00',
		'12:30'
	]);
});
