import { describe, expect, it } from 'vitest';
import { isFulfilled, pickQuests, type TopicSummary } from './quests';

const today = 100;
const topic = (kind: string, changes: Partial<TopicSummary> = {}): TopicSummary => ({
	kind,
	name: kind,
	difficulty: 'easy',
	tier: 'new',
	weak: false,
	practicedToday: false,
	flawlessToday: false,
	...changes
});

describe('picking', () => {
	it('starts with what needs it the most', () => {
		const quests = pickQuests(
			[
				{ tool: 'tcp-trainer', topics: [topic('a'), topic('b', { tier: 'progress', weak: true })] },
				{ tool: 'http-quiz', topics: [topic('c', { tier: 'solid', lastDay: today + 1 })] },
				{ tool: 'cidr-trainer', topics: [topic('d', { tier: 'progress', lastDay: today + 20 })] }
			],
			today
		);
		expect(quests.map(({ type, kind }) => [type, kind])).toEqual([
			['fix', 'b'],
			['rescue', 'c'],
			['flawless', 'd']
		]);
	});

	it('has three different easy tasks for a new user', () => {
		const topics = ['a', 'b', 'c'].flatMap((kind) => [
			topic(kind),
			topic(kind, { difficulty: 'hard' })
		]);
		for (let i = 0; i < 20; i++) {
			const quests = pickQuests(
				[
					{ tool: 'tcp-trainer', topics },
					{ tool: 'http-quiz', topics }
				],
				today
			);
			expect(quests.map(({ type }) => type)).toEqual(['flawless', 'try', 'flawless']);
			expect(quests.every(({ difficulty }) => difficulty === 'easy')).toBe(true);
			expect(new Set(quests.map(({ tool, kind }) => tool + kind)).size).toBe(3);
			expect(quests[0].tool).not.toBe(quests[1].tool);
		}
	});

	it('leaves mastered topics alone until they are about to fade', () => {
		const mastered = (lastDay: number) => [
			{ tool: 'tcp-trainer' as const, topics: [topic('a', { tier: 'mastered', lastDay })] }
		];
		expect(pickQuests(mastered(today + 10), today)).toEqual([]);
		expect(pickQuests(mastered(today + 3), today)).toMatchObject([{ type: 'rescue' }]);
	});
});

it('recognizes fulfilled quests', () => {
	const review = { day: today, interval: 7 };
	const weak = { review, recent: [false, true], flawlessDays: [] };
	const good = { review, recent: [false, true, true, true], flawlessDays: [today - 1] };
	expect(isFulfilled('fix', weak, today)).toBe(false);
	expect(isFulfilled('fix', good, today)).toBe(true);
	expect(isFulfilled('rescue', good, today + 1)).toBe(false);
	expect(isFulfilled('try', weak, today)).toBe(true);
	expect(isFulfilled('flawless', good, today)).toBe(false);
	expect(isFulfilled('flawless', good, today - 1)).toBe(true);
});
