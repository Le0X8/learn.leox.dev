import { expect, it } from 'vitest';
import { layout } from './structs';

const struct = (...sizes: number[]) =>
	sizes.map((size, index) => ({ type: 'x', name: `field${index}`, size }));

it('packs fields without gaps', () => {
	expect(layout(struct(1, 4, 2), true)).toEqual({ offsets: [0, 1, 5], size: 7 });
});

it('aligns fields and the total size', () => {
	expect(layout(struct(1, 4, 2), false)).toEqual({ offsets: [0, 4, 8], size: 12 });
	expect(layout(struct(4, 2, 1, 1), false)).toEqual({ offsets: [0, 4, 6, 7], size: 8 });
	expect(layout(struct(1, 2, 1), false)).toEqual({ offsets: [0, 2, 4], size: 6 });
});
