import { expect, it } from 'vitest';
import { cumulativeAcks, exchange, segmentation } from './exercises';

it('numbers data and ACKs, also when a host sends twice in a row', () => {
	const segments = exchange({ Laptop: 500, Server: 80 }, [
		{ from: 'Laptop', bytes: 40 },
		{ from: 'Server', bytes: 25 },
		{ from: 'Server', bytes: 10 }
	]);
	expect(segments.map(({ from, bytes, seq, ack }) => [from, bytes, seq, ack])).toEqual([
		['Laptop', 40, 500, 80],
		['Server', 0, 80, 540],
		['Server', 25, 80, 540],
		['Laptop', 0, 540, 105],
		['Server', 10, 105, 540],
		['Laptop', 0, 540, 115]
	]);
});

it('repeats the ACK for a gap and jumps once it is filled', () => {
	expect(cumulativeAcks(100, 10, [0, 2, 3, 1])).toEqual([110, 110, 110, 140]);
	expect(cumulativeAcks(100, 10, [1, 3, 0, 2])).toEqual([100, 100, 120, 140]);
});

it('splits a file into full segments and a rest', () => {
	expect(segmentation(2500, 1000, 70)).toEqual({ segments: 3, lastSize: 500, lastSeq: 2070 });
	expect(segmentation(2000, 1000, 70)).toEqual({ segments: 2, lastSize: 1000, lastSeq: 1070 });
});
