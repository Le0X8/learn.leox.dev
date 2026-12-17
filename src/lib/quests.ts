/** Three small tasks per day, picked from what the user needs to practice. Pure functions, see `daily.svelte.ts`. */
import type { ToolSlug } from './catalog';
import { isWeak, type Tier, type Topic } from './mastery';
import { levels, pick, type Difficulty, type Rng } from './trainer/exercise';

/**
 * What a quest is about: one topic (`Trainer.svelte` then only asks for it), one tool, or anything.
 * `target` is how often it takes, for those that count something.
 */
export const questTypes = {
	fix: { scope: 'topic', title: 'Get a failing topic back on track' },
	rescue: { scope: 'topic', title: 'Refresh a topic before it fades' },
	solidify: { scope: 'topic', title: 'Make a topic solid' },
	master: { scope: 'topic', title: 'Master a topic' },
	flawless: { scope: 'topic', title: 'Finish a flawless set' },
	try: { scope: 'topic', title: 'Try something new', target: 3, unit: 'correct' },
	stepUp: { scope: 'topic', title: 'Step up the difficulty', target: 5, unit: 'correct' },
	focus: { scope: 'tool', title: 'Focus on one tool', target: 20, unit: 'exercises' },
	dust: { scope: 'tool', title: 'Dust off an old tool', target: 10, unit: 'correct' },
	quick: { scope: 'tool', title: 'Beat the clock', target: 15, unit: 'within the target time' },
	variety: { scope: 'any', title: 'Mix it up', target: 5, unit: 'different tools' },
	row: { scope: 'any', title: 'No mistakes', target: 15, unit: 'correct in a row' },
	volume: { scope: 'any', title: 'Keep going', target: 40, unit: 'exercises' },
	hard: { scope: 'any', title: 'The hard way', target: 12, unit: 'hard ones correct' }
} as const satisfies Record<
	string,
	{ scope: 'topic' | 'tool' | 'any'; title: string; target?: number; unit?: string }
>;
export type QuestType = keyof typeof questTypes;

interface QuestTopic {
	tool: ToolSlug;
	/** Exercise kind, which is the topic together with the difficulty. */
	kind: string;
	/** Display name of the kind. */
	name: string;
	difficulty: Difficulty;
}

export interface Quest {
	type: QuestType;
	/** Only for the scope `tool`; those about a topic have it in there. */
	tool?: ToolSlug;
	topic?: QuestTopic;
	/** Towards the target. */
	count: number;
	/** Tools used so far, for `variety`. */
	tools?: readonly string[];
	done: boolean;
}

export const questTool = (quest: Quest) => quest.topic?.tool ?? quest.tool;

/** How often it takes; undefined if the state of the topic decides. */
export function questTarget(type: QuestType) {
	const definition = questTypes[type];
	return 'target' in definition ? { target: definition.target, unit: definition.unit } : undefined;
}

export interface TopicSummary {
	kind: string;
	name: string;
	difficulty: Difficulty;
	tier: Tier;
	/** At any time, even if it was forgotten since then. */
	tried: boolean;
	weak: boolean;
	practicedToday: boolean;
	flawlessToday: boolean;
	/** Days with a flawless set that count towards mastery. */
	flawlessDays: number;
	/** Correct answers that are missing to be solid. */
	missing: number;
	/** The last day before it drops a tier without practice. Missing if it has none to lose. */
	lastDay?: number;
}

export interface QuestTool {
	tool: ToolSlug;
	topics: readonly TopicSummary[];
	/** Time tracking is on. */
	timed: boolean;
	/** Missing if it was never used. */
	lastUsed?: number;
}

/** One quest of each group per day: what is urgent, a step ahead, and a challenge. */
const groups: readonly (readonly QuestType[])[] = [
	['fix', 'rescue', 'solidify', 'master'],
	['flawless', 'try', 'stepUp', 'focus', 'dust'],
	['variety', 'row', 'volume', 'hard', 'quick']
];
export const questsPerDay = groups.length;

/** Topics that fade within this many days are worth rescuing. */
export const rescueDays = 3;
/** A topic can become solid in one session if not more answers than this are missing. */
const solidifyAnswers = 12;
/** Days without use after which a tool is dusty. */
const dustyAfter = 7;

type Candidate = Pick<Quest, 'tool' | 'topic'>;

function candidatesFor(
	type: QuestType,
	tools: readonly QuestTool[],
	today: number
): readonly Candidate[] {
	const topics = tools.flatMap(({ tool, topics }) => topics.map((topic) => ({ ...topic, tool })));
	const some = (matches: (topic: (typeof topics)[number]) => boolean) =>
		topics.filter(matches).map(({ tool, kind, name, difficulty }) => ({
			topic: { tool, kind, name, difficulty }
		}));
	const toolsWhere = (matches: (tool: QuestTool) => boolean) =>
		tools.filter(matches).map(({ tool }) => ({ tool }));
	const isGood = (tier: Tier) => tier === 'solid' || tier === 'mastered';

	switch (type) {
		case 'fix':
			return some(({ weak }) => weak);
		case 'rescue':
			return some(
				({ lastDay, weak, practicedToday }) =>
					lastDay !== undefined && !weak && !practicedToday && lastDay - today <= rescueDays
			);
		case 'solidify':
			return some(
				({ tier, weak, missing }) => tier === 'progress' && !weak && missing <= solidifyAnswers
			);
		case 'master':
			return some(
				({ tier, flawlessDays, flawlessToday }) =>
					tier === 'solid' && flawlessDays === 2 && !flawlessToday
			);
		case 'flawless': {
			const started = some(
				({ tier, weak, flawlessToday }) =>
					(tier === 'progress' || tier === 'solid') && !weak && !flawlessToday
			);
			return started.length ? started : candidatesFor('try', tools, today);
		}
		case 'try': {
			const easy = some(({ tier, difficulty }) => tier === 'new' && difficulty === 'easy');
			return easy.length ? easy : some(({ tier }) => tier === 'new');
		}
		case 'stepUp':
			return some(({ tool, kind, difficulty, tier }) => {
				const easier = levels[levels.indexOf(difficulty) - 1];
				return (
					tier === 'new' &&
					topics.some(
						(other) =>
							other.tool === tool &&
							other.kind === kind &&
							other.difficulty === easier &&
							isGood(other.tier)
					)
				);
			});
		case 'focus':
			return toolsWhere(({ topics }) =>
				topics.some(({ tier }) => tier === 'progress' || tier === 'solid')
			);
		case 'dust':
			return toolsWhere(({ lastUsed }) => lastUsed !== undefined && today - lastUsed >= dustyAfter);
		case 'quick':
			return toolsWhere(({ timed }) => timed);
		case 'variety':
			return tools.length >= questTypes.variety.target ? [{}] : [];
		case 'hard':
			// Only for those who got that far in some topic.
			return topics.some(
				({ difficulty, tier }) =>
					(difficulty === 'hard' && tier !== 'new') || (difficulty === 'medium' && isGood(tier))
			)
				? [{}]
				: [];
		case 'row':
		case 'volume':
			return tools.length ? [{}] : [];
	}
}

const sameTopic = (a: QuestTopic | undefined, b: QuestTopic | undefined) =>
	a && b && a.tool === b.tool && a.kind === b.kind && a.difficulty === b.difficulty;

export function pickQuests(
	tools: readonly QuestTool[],
	today: number,
	/** Types of the last time, to have some variety. */
	previous: readonly QuestType[] = [],
	rng: Rng = Math.random
): Quest[] {
	const quests: Quest[] = [];
	const add = (types: readonly QuestType[]) => {
		const options = types
			.filter((type) => !quests.some((quest) => quest.type === type))
			.map((type) => {
				const unused = candidatesFor(type, tools, today).filter(
					({ topic }) => !quests.some((quest) => sameTopic(quest.topic, topic))
				);
				const otherTools = unused.filter((candidate) => {
					const tool = candidate.topic?.tool ?? candidate.tool;
					return !tool || !quests.some((quest) => questTool(quest) === tool);
				});
				return { type, candidates: otherTools.length ? otherTools : unused };
			})
			.filter(({ candidates }) => candidates.length);
		const fresh = options.filter(({ type }) => !previous.includes(type));
		if (!options.length) return;
		const { type, candidates } = pick(rng, fresh.length ? fresh : options);
		quests.push({ type, ...pick(rng, candidates), count: 0, done: false });
	};
	for (const group of groups) add(group);
	// Nothing is urgent for new users, for example.
	for (const group of [groups[1], groups[2], groups[0]])
		if (quests.length < questsPerDay) add(group);
	return quests;
}

/** A finished exercise, as far as quests and achievements care. */
export interface ExerciseEvent {
	tool: ToolSlug;
	kind: string;
	difficulty: Difficulty;
	correct: boolean;
	/** Correct within the target time. False without time tracking. */
	quick: boolean;
	/** After the exercise. */
	topic: Topic;
	tier: Tier;
}

/** The quest after an exercise. Finished ones don't change anymore. */
export function advanceQuest(quest: Quest, event: ExerciseEvent, today: number): Quest {
	if (quest.done) return quest;
	if ((questTool(quest) ?? event.tool) !== event.tool) return quest;
	if (
		quest.topic &&
		(quest.topic.kind !== event.kind || quest.topic.difficulty !== event.difficulty)
	)
		return quest;

	const { correct, topic, tier } = event;
	const decided = (done: boolean) => (done ? { ...quest, done } : quest);
	const counted = (count: number, changes: Partial<Quest> = {}) => ({
		...quest,
		...changes,
		count,
		done: count >= questTarget(quest.type)!.target
	});
	const countIf = (matches: boolean) => (matches ? counted(quest.count + 1) : quest);

	switch (quest.type) {
		case 'fix':
			return decided(!isWeak(topic));
		case 'rescue':
			return decided(correct);
		case 'solidify':
			return decided(tier === 'solid' || tier === 'mastered');
		case 'master':
			return decided(tier === 'mastered');
		case 'flawless':
			return decided(topic.flawlessDays.includes(today));
		case 'focus':
		case 'volume':
			return countIf(true);
		case 'try':
		case 'stepUp':
		case 'dust':
			return countIf(correct);
		case 'hard':
			return countIf(correct && event.difficulty === 'hard');
		case 'quick':
			return countIf(event.quick);
		case 'row':
			return counted(correct ? quest.count + 1 : 0);
		case 'variety': {
			const tools = [...new Set([...(quest.tools ?? []), event.tool])];
			return counted(tools.length, { tools });
		}
	}
}
