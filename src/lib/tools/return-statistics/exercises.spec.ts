import { expect, it } from 'vitest';
import { geometricMean, mean, sampleDeviation } from './exercises';

it('averages returns', () => {
	expect(mean([0.5, -0.5])).toBe(0);
	expect(geometricMean([0.5, -0.5])).toBeCloseTo(-0.13397);
	expect(sampleDeviation([0.1, 0.2, 0.3])).toBeCloseTo(0.1);
});
