import { expect, it } from 'vitest';
import { initialTables, iterate, type Network } from './exercises';

const network: Network = {
	P: { Q: 1, R: 7 },
	Q: { P: 1, R: 2 },
	R: { P: 7, Q: 2, S: 3 },
	S: { R: 3 }
};
const start = initialTables(network);
const first = iterate(network, start);
const second = iterate(network, first);

it('starts with the link costs only', () => {
	expect(start.P).toEqual({
		Q: { Q: 1, R: Infinity },
		R: { Q: Infinity, R: 7 },
		S: { Q: Infinity, R: Infinity }
	});
});

it('adds the link cost to the distances of the neighbors', () => {
	expect(first.P).toEqual({
		Q: { Q: 1, R: 9 },
		R: { Q: 3, R: 7 },
		S: { Q: Infinity, R: 10 }
	});
	expect(first.S).toEqual({ P: { R: 10 }, Q: { R: 5 }, R: { R: 3 } });
});

it('uses the best distances of the previous iteration', () => {
	expect(second.P).toEqual({
		Q: { Q: 1, R: 9 },
		R: { Q: 3, R: 7 },
		S: { Q: 6, R: 10 }
	});
	// Via R, which has learned the shorter way through Q.
	expect(second.S.P).toEqual({ R: 6 });
});
