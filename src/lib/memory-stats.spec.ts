import { expect, it } from 'vitest';
import { memoryStats } from './memory-stats';

it('sums up saved data', () => {
	const day = { correct: 1, slow: 0, failed: 0, times: [] };
	const topic = (recent: boolean[], flawlessDays: number[]) => ({ recent, flawlessDays });
	const stats = memoryStats({
		'a:progress': {
			scores: { x: { correct: 5, slow: 1, failed: 2 }, y: { correct: 1, slow: 0, failed: 0 } },
			topics: {
				easy: { x: topic([true, true], [1, 2, 3]), y: topic([], []) },
				hard: { x: topic([true, false, false], [1, 2, 3]), y: topic([true], [1]) }
			},
			days: { '2027-01-05': day, '2027-01-04': day }
		},
		'b:progress': {
			scores: { z: { correct: 10, slow: 0, failed: 0 } },
			days: { '2027-01-05': day }
		},
		'b:settings': { scores: { z: { correct: 1000 } } },
		achievements: { earned: { mastered: 1 }, stats: { quests: 3, boards: 1 } }
	});
	expect(stats).toEqual({
		exercises: 19,
		mastered: 1,
		started: 3,
		days: 2,
		stars: 16,
		lastDay: '2027-01-05'
	});
});

it('tolerates invalid data', () => {
	const nothing = { exercises: 0, mastered: 0, started: 0, days: 0, stars: 0, lastDay: undefined };
	expect(memoryStats({})).toEqual(nothing);
	expect(
		memoryStats({
			'a:progress': null,
			'b:progress': { scores: 5, topics: { easy: [null] }, days: [] },
			'c:progress': { scores: { x: { correct: 'many' } } },
			achievements: 'x'
		})
	).toEqual(nothing);
});
