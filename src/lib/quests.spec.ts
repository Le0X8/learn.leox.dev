import { describe, expect, it } from 'vitest';
import { newTopic } from './mastery';
import {
	advanceQuest,
	advanceRunQuest,
	pickQuests,
	questsPerDay,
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
	target: 60_000,
	...changes
});
const tool = (slug: QuestTool['tool'], ...topics: TopicSummary[]): QuestTool => ({
	tool: slug,
	topics
});

/** Everything that can come up. */
function possible(tools: QuestTool[], bossCourses: string[] = []) {
	const found = new Map<QuestType, Set<string | undefined>>();
	for (let i = 0; i < 500; i++)
		for (const quest of pickQuests(tools, today, [], Math.random, [], bossCourses))
			found.set(
				quest.type,
				(found.get(quest.type) ?? new Set()).add(quest.topic?.kind ?? quest.tool ?? quest.course)
			);
	return found;
}

describe('picking', () => {
	it('has six different quests for new users, without anything they cannot do yet', () => {
		const tools = [
			tool('tcp-trainer', topic('a'), topic('a', { difficulty: 'hard' })),
			tool('http-quiz', topic('b')),
			tool('cidr-trainer', topic('c')),
			tool('port-trainer', topic('d')),
			tool('dns-resolution', topic('e'))
		];
		for (let i = 0; i < 100; i++) {
			const quests = pickQuests(tools, today);
			expect(new Set(quests.map(({ type }) => type)).size).toBe(questsPerDay);
			for (const quest of quests) expect(quest.topic?.difficulty ?? 'easy').toBe('easy');
		}
		expect([...possible(tools).keys()].sort()).toEqual(
			['correct', 'explore', 'flawless', 'row', 'run', 'try', 'variety', 'volume'].sort()
		);
	});

	it('uses every type, each for fitting topics and tools', () => {
		const found = possible(
			[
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
				{
					...tool(
						'cidr-trainer',
						topic('new'),
						topic('tried', { difficulty: 'medium', tier: 'progress', weak: true })
					),
					lastUsed: today - 7
				},
				{
					...tool(
						'hamming-trainer',
						topic('hard', { difficulty: 'hard', tier: 'progress', weak: true })
					),
					lastUsed: today - 6
				},
				tool(
					'port-trainer',
					topic('good', { tier: 'mastered', practicedToday: true }),
					topic('good-2', { tier: 'mastered', practicedToday: true }),
					topic('good-3', { tier: 'mastered', practicedToday: true }),
					topic('good-4', { tier: 'mastered', practicedToday: true })
				)
			],
			['rvs']
		);
		const of = (type: QuestType) => [...(found.get(type) ?? [])].sort();
		expect([...found.keys()].sort()).toEqual(Object.keys(questTypes).sort());
		expect(of('fix')).toEqual(['failing', 'hard', 'tried']);
		expect(of('rescue')).toEqual(['fading']);
		expect(of('solidify')).toEqual(['almost-solid']);
		expect(of('master')).toEqual(['almost-mastered']);
		expect(of('flawless')).toEqual(['almost-mastered', 'almost-solid']);
		expect(of('try')).toEqual(['new']);
		expect(of('boss')).toEqual(['rvs']);
		expect(of('stepUp')).toEqual(['almost-mastered']);
		expect(of('polish')).toEqual(['fading', 'lasting']);
		expect(of('sweep')).toEqual(['http-quiz', 'port-trainer', 'tcp-trainer']);
		expect(of('toolRow')).toEqual(['http-quiz', 'port-trainer', 'tcp-trainer']);
		expect(of('climb')).toEqual(['cidr-trainer']);
		expect(of('dust')).toEqual(['cidr-trainer']);
		expect(of('quick')).toEqual(['http-quiz', 'port-trainer', 'tcp-trainer']);
	});

	const beginner = [
		'tcp-trainer',
		'http-quiz',
		'cidr-trainer',
		'port-trainer',
		'dns-resolution'
	].map((slug) => tool(slug as QuestTool['tool'], topic(slug), topic(`${slug}-2`)));

	it('avoids the types of the last time, and similar ones on the same day', () => {
		for (let i = 0; i < 100; i++) {
			const types = pickQuests(beginner, today, ['try', 'volume']).map(({ type }) => type);
			expect(types).toHaveLength(questsPerDay);
			expect(types).not.toContain('volume');
			expect(types.includes('try') && types.includes('explore')).toBe(false);
		}
	});

	it('adds to the quests that were already picked', () => {
		const kept: Quest[] = [{ type: 'volume', count: 3, done: false }];
		const quests = pickQuests(beginner, today, [], Math.random, kept);
		expect(quests[0]).toBe(kept[0]);
		expect(quests).toHaveLength(questsPerDay);
		expect(quests.map(({ type }) => type)).not.toContain('correct');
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
		first: false,
		flawless: false,
		fixed: false,
		promoted: false,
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
		const started = quest('variety', { count: 4, seen: ['a', 'b', 'c', 'd'] });
		expect(run(started, {})).toMatchObject({ count: 5, done: true });
		const finished = quest('volume', { count: 40, done: true });
		expect(run(finished, {})).toBe(finished);
	});

	it('counts different things once', () => {
		const a = { kind: 'a', fixed: true, promoted: true, first: true, flawless: true };
		for (const type of ['amends', 'promote', 'explore', 'sets'] as const) {
			expect(run(quest(type), a, a, {}).count).toBe(1);
			expect(run(quest(type), a, { ...a, kind: 'b' }, { ...a, difficulty: 'hard' }).count).toBe(
				type === 'amends' || type === 'promote' ? 2 : 3
			);
		}
		const climb = quest('climb', { tool: 'tcp-trainer' });
		const steps = [{}, { difficulty: 'medium' }, { difficulty: 'hard' }] as const;
		expect(run(climb, ...steps).done).toBe(true);
		expect(run(climb, {}, {}, { difficulty: 'hard', correct: false }).count).toBe(1);
		expect(run(quest('sweep', { tool: 'tcp-trainer' }), {}, { kind: 'b' }, {}).count).toBe(2);
	});

	it('only looks at hard exercises on the tightrope', () => {
		const hard = { difficulty: 'hard' } as const;
		const wrong = { correct: false };
		expect(run(quest('hardRow'), hard, hard, wrong, {}, hard).count).toBe(3);
		expect(run(quest('hardRow'), hard, hard, { ...hard, ...wrong }, hard).count).toBe(1);
	});

	it('notices runs', () => {
		const result = { day: today, type: 'daily', correct: 26, time: 1, target: 1 } as const;
		expect(run(quest('run'), {}).done).toBe(false);
		expect(advanceRunQuest(quest('run'), result).done).toBe(true);
		expect(advanceRunQuest(quest('sharpRun'), result).done).toBe(false);
		expect(advanceRunQuest(quest('sharpRun'), { ...result, correct: 27 }).done).toBe(true);
		expect(advanceRunQuest(quest('volume'), result).done).toBe(false);
	});
});
