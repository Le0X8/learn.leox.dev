import { describe, expect, it } from 'vitest';
import { newTopic } from './mastery';
import {
	advanceQuest,
	pickQuests,
	questTypes,
	type ExerciseEvent,
	type Quest,
	type QuestTool,
	type QuestType,
	type TopicSummary
} from './quests';

const today = 100;
const topic = (kind: string, changes: Partial<TopicSummary> = {}): TopicSummary => ({
	kind,
	name: kind,
	difficulty: 'easy',
	tier: 'new',
	tried: false,
	weak: false,
	practicedToday: false,
	flawlessToday: false,
	flawlessDays: 0,
	missing: 3,
	...changes
});
const tool = (slug: QuestTool['tool'], ...topics: TopicSummary[]): QuestTool => ({
	tool: slug,
	topics,
	timed: false
});

/** Everything that can come up. */
function possible(tools: QuestTool[]) {
	const found = new Map<QuestType, Set<string | undefined>>();
	for (let i = 0; i < 500; i++)
		for (const quest of pickQuests(tools, today))
			found.set(
				quest.type,
				(found.get(quest.type) ?? new Set()).add(quest.topic?.kind ?? quest.tool)
			);
	return found;
}

describe('picking', () => {
	it('has three different quests for new users, without anything they cannot do yet', () => {
		const tools = [
			tool('tcp-trainer', topic('a'), topic('a', { difficulty: 'hard' })),
			tool('http-quiz', topic('b')),
			tool('cidr-trainer', topic('c')),
			tool('port-trainer', topic('d')),
			tool('dns-resolution', topic('e'))
		];
		for (let i = 0; i < 100; i++) {
			const quests = pickQuests(tools, today);
			expect(new Set(quests.map(({ type }) => type)).size).toBe(3);
			for (const quest of quests) expect(quest.topic?.difficulty ?? 'easy').toBe('easy');
		}
		expect([...possible(tools).keys()].sort()).toEqual(
			['flawless', 'row', 'try', 'variety', 'volume'].sort()
		);
	});

	it('uses every type, each for fitting topics and tools', () => {
		const found = possible([
			tool(
				'tcp-trainer',
				topic('failing', { tier: 'progress', weak: true }),
				topic('fading', { tier: 'mastered', lastDay: today + 3 }),
				topic('lasting', { tier: 'mastered', lastDay: today + 4 })
			),
			tool(
				'http-quiz',
				topic('almost-solid', { tier: 'progress', missing: 12 }),
				topic('far-from-solid', { tier: 'progress', missing: 13, flawlessToday: true }),
				topic('almost-mastered', { tier: 'solid', flawlessDays: 2 }),
				topic('almost-mastered', { tier: 'new', difficulty: 'medium' })
			),
			{ ...tool('cidr-trainer', topic('new')), timed: true, lastUsed: today - 7 },
			{
				...tool(
					'hamming-trainer',
					topic('hard', { difficulty: 'hard', tier: 'progress', weak: true })
				),
				lastUsed: today - 6
			},
			tool('port-trainer')
		]);
		const of = (type: QuestType) => [...(found.get(type) ?? [])].sort();
		expect([...found.keys()].sort()).toEqual(Object.keys(questTypes).sort());
		expect(of('fix')).toEqual(['failing', 'hard']);
		expect(of('rescue')).toEqual(['fading']);
		expect(of('solidify')).toEqual(['almost-solid']);
		expect(of('master')).toEqual(['almost-mastered']);
		expect(of('flawless')).toEqual(['almost-mastered', 'almost-solid']);
		expect(of('try')).toEqual(['new']);
		expect(of('stepUp')).toEqual(['almost-mastered']);
		expect(of('dust')).toEqual(['cidr-trainer']);
		expect(of('quick')).toEqual(['cidr-trainer']);
	});

	it('avoids the types of the last time', () => {
		const slugs = ['tcp-trainer', 'http-quiz', 'cidr-trainer', 'port-trainer', 'dns-resolution'];
		const tools = slugs.map((slug) => tool(slug as QuestTool['tool'], topic(slug)));
		for (let i = 0; i < 50; i++) {
			const types = pickQuests(tools, today, ['variety', 'row']).map(({ type }) => type);
			expect(types).toContain('volume');
		}
	});
});

describe('advancing', () => {
	const quest = (type: QuestType, changes: Partial<Quest> = {}): Quest => ({
		type,
		count: 0,
		done: false,
		...changes
	});
	const event = (changes: Partial<ExerciseEvent> = {}): ExerciseEvent => ({
		tool: 'tcp-trainer',
		kind: 'a',
		difficulty: 'easy',
		correct: true,
		quick: false,
		topic: newTopic,
		tier: 'progress',
		...changes
	});
	const run = (start: Quest, ...events: Partial<ExerciseEvent>[]) =>
		events.reduce((current, changes) => advanceQuest(current, event(changes), today), start);

	it('only looks at its topic', () => {
		const about = { tool: 'tcp-trainer', kind: 'a', name: 'A', difficulty: 'easy' } as const;
		const trying = quest('try', { topic: about });
		expect(run(trying, { kind: 'b' }, { difficulty: 'hard' }, { tool: 'http-quiz' }).done).toBe(
			false
		);
		expect(run(trying, {}, {}, { correct: false }).done).toBe(false);
		expect(run(trying, {}, { correct: false }, {}, {}).done).toBe(true);
	});

	it('looks at the state of the topic', () => {
		const recent = (...recent: boolean[]) => ({ topic: { ...newTopic, recent } });
		expect(run(quest('fix'), recent(false, true)).done).toBe(false);
		expect(run(quest('fix'), recent(false, true, true, true)).done).toBe(true);
		expect(run(quest('solidify'), { tier: 'solid' }).done).toBe(true);
		expect(run(quest('master'), { tier: 'solid' }).done).toBe(false);
		expect(run(quest('master'), { tier: 'mastered' }).done).toBe(true);
		const flawless = (day: number) => ({ topic: { ...newTopic, flawlessDays: [day] } });
		expect(run(quest('flawless'), flawless(today - 1)).done).toBe(false);
		expect(run(quest('flawless'), flawless(today)).done).toBe(true);
	});

	it('counts', () => {
		const times = (count: number, changes: Partial<ExerciseEvent> = {}) =>
			Array.from({ length: count }, () => changes);
		expect(run(quest('row'), ...times(14), { correct: false }, ...times(14))).toMatchObject({
			count: 14,
			done: false
		});
		expect(run(quest('row'), ...times(15)).done).toBe(true);
		expect(run(quest('volume'), ...times(40, { correct: false })).done).toBe(true);
		expect(run(quest('hard'), ...times(9), ...times(4, { difficulty: 'hard' })).count).toBe(4);
		expect(run(quest('quick'), ...times(3), {}, { quick: true }).count).toBe(1);
		expect(
			run(quest('variety'), {}, {}, { tool: 'http-quiz' }, { tool: 'cidr-trainer' })
		).toMatchObject({ count: 3, done: false });
		const started = quest('variety', { count: 4, tools: ['a', 'b', 'c', 'd'] });
		expect(run(started, {})).toMatchObject({ count: 5, done: true });
		const finished = quest('volume', { count: 40, done: true });
		expect(run(finished, {})).toBe(finished);
	});
});
