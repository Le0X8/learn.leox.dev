import { expect, it } from 'vitest';
import type { ToolSlug } from './catalog';
import { courseProgress, mostStruggling } from './course-progress';
import { noAttempts } from './practice';

const tool = (slug: ToolSlug, mastered: number, total: number, weakNames: string[] = []) => ({
	tool: slug,
	summarize: () => ({
		counts: noAttempts,
		streak: 0,
		weakAreas: weakNames.map((name) => ({ kind: name, name, difficulty: 'easy' as const })),
		tiers: {
			mastered,
			solid: 0,
			progress: weakNames.length,
			new: total - mastered - weakNames.length
		},
		remaining: [],
		topics: [],
		days: { '2027-01-13': { correct: 2, slow: 0, failed: 1, times: [] } }
	})
});

it('counts the areas of all tools and lists the failing ones first', () => {
	const progress = courseProgress({
		tools: [
			tool('tcp-trainer', 6, 6),
			tool('cidr-trainer', 1, 9),
			tool('hamming-trainer', 1, 6, ['a', 'b'])
		]
	});
	expect(progress).toMatchObject({
		tiers: { mastered: 8, solid: 0, progress: 2, new: 11 },
		total: 21,
		weak: 2
	});
	expect(progress.mastered).toBe(38);
	expect(progress.days['2027-01-13']).toMatchObject({ correct: 6, failed: 3 });
	expect(progress.open.map(({ tool }) => tool)).toEqual(['hamming-trainer', 'cidr-trainer']);
});

it('only shows 100% if nothing is left', () => {
	expect(courseProgress({ tools: [tool('tcp-trainer', 299, 300)] }).mastered).toBe(99);
	expect(courseProgress({ tools: [tool('tcp-trainer', 300, 300)] }).mastered).toBe(100);
	expect(courseProgress({ tools: [] }).mastered).toBe(0);
});

it('picks the course with the most failures, then the least mastered one', () => {
	const course = (name: string, ...tools: Parameters<typeof courseProgress>[0]['tools']) => ({
		name,
		progress: courseProgress({ tools })
	});
	const good = course('good', tool('tcp-trainer', 5, 6));
	const untouched = course('untouched', tool('tcp-trainer', 0, 6));
	const failing = course('failing', tool('tcp-trainer', 4, 6, ['a']));
	const empty = course('empty');
	expect(mostStruggling([good, untouched, failing])?.name).toBe('failing');
	expect(mostStruggling([empty, good, untouched])?.name).toBe('untouched');
	expect(mostStruggling([empty])).toBeUndefined();
});
