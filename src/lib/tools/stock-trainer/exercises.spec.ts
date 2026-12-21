import { expect, it } from 'vitest';
import { splitDividend } from './exercises';

it('serves preference shares first', () => {
	// 100 preference and 200 ordinary shares, at least €2 for the preference ones
	expect(splitDividend(150, 100, 200, 2, 0)).toEqual({ preference: 1.5, ordinary: 0 });
	expect(splitDividend(300, 100, 200, 2, 0)).toEqual({ preference: 2, ordinary: 0.5 });
	expect(splitDividend(900, 100, 200, 2, 0)).toEqual({ preference: 3, ordinary: 3 });
	expect(splitDividend(910, 100, 200, 2, 0.1)).toEqual({ preference: 3.1, ordinary: 3 });
});
