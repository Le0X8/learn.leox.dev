/** Small tasks for every day, picked from what the user needs to practice. Pure functions, see `daily.svelte.ts`. */
import type { ToolSlug } from './catalog';
import { isWeak, type Tier, type Topic } from './mastery';
import { isSharp, sharpAnswers, type RunResult } from './runs';
import { levels, pick, type Difficulty, type Rng } from './trainer/exercise';

/**
 * What a quest is about: one topic (`Trainer.svelte` then only asks for it), one tool, a run, a
 * boss, or anything. `target` is how often it takes, for those that count something.
 */
export const questTypes = {
	fix: { scope: 'topic', title: 'Get a failing topic back on track' },
	rescue: { scope: 'topic', title: 'Refresh a topic before it fades' },
	solidify: { scope: 'topic', title: 'Make a topic solid' },
	master: { scope: 'topic', title: 'Master a topic' },
	polish: { scope: 'topic', title: 'Polish a gem', target: 3, unit: 'correct' },
	amends: { scope: 'any', title: 'Make amends', target: 2, unit: 'failing topics fixed' },
	promote: { scope: 'any', title: 'Level up', target: 2, unit: 'topics raised to a better tier' },
	flawless: { scope: 'topic', title: 'Finish a flawless set' },
	try: { scope: 'topic', title: 'Try something new', target: 3, unit: 'correct' },
	stepUp: { scope: 'topic', title: 'Step up the difficulty', target: 5, unit: 'correct' },
	focus: { scope: 'tool', title: 'Focus on one tool', target: 20, unit: 'exercises' },
	dust: { scope: 'tool', title: 'Dust off an old tool', target: 10, unit: 'correct' },
	climb: { scope: 'tool', title: 'Climb the ladder', target: 3, unit: 'difficulties correct' },
	sweep: { scope: 'tool', title: 'Clean sweep', target: 3, unit: 'kinds correct' },
	toolRow: { scope: 'tool', title: 'Find your rhythm', target: 8, unit: 'correct in a row' },
	explore: { scope: 'any', title: 'Break new ground', target: 4, unit: 'new topics tried' },
	variety: { scope: 'any', title: 'Mix it up', target: 5, unit: 'different tools' },
	row: { scope: 'any', title: 'No mistakes', target: 15, unit: 'correct in a row' },
	volume: { scope: 'any', title: 'Keep going', target: 40, unit: 'exercises' },
	correct: { scope: 'any', title: 'Get it right', target: 30, unit: 'correct' },
	medium: { scope: 'any', title: 'Middle ground', target: 15, unit: 'medium ones correct' },
	hard: { scope: 'any', title: 'The hard way', target: 12, unit: 'hard ones correct' },
	hardRow: { scope: 'any', title: 'Tightrope', target: 5, unit: 'hard ones correct in a row' },
	sets: { scope: 'any', title: 'Clean up', target: 4, unit: 'flawless sets' },
	quick: { scope: 'tool', title: 'Beat the clock', target: 15, unit: 'within the target time' },
	run: { scope: 'run', title: 'Finish a run', target: 1, unit: 'Any run of today' },
	sharpRun: {
		scope: 'run',
		title: `Get ${sharpAnswers} right in a run`,
		target: 1,
		unit: 'Any run of today'
	},
	boss: { scope: 'boss', title: 'Beat a boss', target: 1, unit: 'Any that is ready' }
} as const satisfies Record<
	string,
	{
		scope: 'topic' | 'tool' | 'any' | 'run' | 'boss';
		title: string;
		target?: number;
		unit?: string;
	}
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
	/** Only for the scope `boss`. */
	course?: string;
	/** Towards the target. */
	count: number;
	/** Different tools, topics or difficulties so far, for those that count them. */
	seen?: readonly string[];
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
	/** Target time in milliseconds. */
	target: number;
	/** The last day before it drops a tier without practice. Missing if it has none to lose. */
	lastDay?: number;
}

export interface QuestTool {
	tool: ToolSlug;
	topics: readonly TopicSummary[];
	/** Missing if it was never used. */
	lastUsed?: number;
}

/** Two quests of each group per day: what is urgent, a step ahead, and a challenge. */
const groups: readonly (readonly QuestType[])[] = [
	['fix', 'rescue', 'solidify', 'master', 'polish', 'amends', 'promote'],
	['flawless', 'try', 'stepUp', 'focus', 'dust', 'climb', 'sweep', 'toolRow', 'explore'],
	[
		'variety',
		'row',
		'volume',
		'correct',
		'medium',
		'hard',
		'hardRow',
		'sets',
		'quick',
		'run',
		'sharpRun',
		'boss'
	]
];
export const questsPerDay = 2 * groups.length;

/** Too much alike for the same day. */
const alike: readonly (readonly QuestType[])[] = [
	['fix', 'amends'],
	['try', 'explore'],
	['row', 'toolRow', 'hardRow'],
	['volume', 'correct'],
	['hard', 'hardRow'],
	['flawless', 'sets'],
	['run', 'sharpRun']
];
const areAlike = (a: QuestType, b: QuestType) =>
	alike.some((types) => types.includes(a) && types.includes(b));

/** Topics that fade within this many days are worth rescuing. */
export const rescueDays = 3;
/** A topic can become solid in one session if not more answers than this are missing. */
const solidifyAnswers = 12;
/** Days without use after which a tool is dusty. */
const dustyAfter = 7;

type Candidate = Pick<Quest, 'tool' | 'topic' | 'course'>;

function candidatesFor(
	type: QuestType,
	tools: readonly QuestTool[],
	today: number,
	/** Courses with a boss that can be fought. */
	bossCourses: readonly string[] = []
): readonly Candidate[] {
	const topics = tools.flatMap(({ tool, topics }) => topics.map((topic) => ({ ...topic, tool })));
	const some = (matches: (topic: (typeof topics)[number]) => boolean) =>
		topics.filter(matches).map(({ tool, kind, name, difficulty }) => ({
			topic: { tool, kind, name, difficulty }
		}));
	const toolsWhere = (matches: (tool: QuestTool) => boolean) =>
		tools.filter(matches).map(({ tool }) => ({ tool }));
	const isGood = (tier: Tier) => tier === 'solid' || tier === 'mastered';
	const { target = 1 } = questTarget(type) ?? {};
	const anythingIf = (possible: boolean): readonly Candidate[] => (possible ? [{}] : []);
	/** Only for those who got that far in some topic. */
	const reached = (difficulty: Difficulty, easier: Difficulty) =>
		topics.some(
			(topic) =>
				(topic.difficulty === difficulty && topic.tier !== 'new') ||
				(topic.difficulty === easier && isGood(topic.tier))
		);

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
			// Being fast takes some knowledge.
			return toolsWhere(({ topics }) => topics.some(({ tier }) => isGood(tier)));
		case 'polish':
			return some(({ tier, practicedToday }) => tier === 'mastered' && !practicedToday);
		case 'amends':
			return anythingIf(topics.filter(({ weak }) => weak).length >= target);
		case 'promote':
			return anythingIf(
				topics.filter(
					({ tier, weak, missing, flawlessDays, flawlessToday }) =>
						(tier === 'progress' && !weak && missing <= solidifyAnswers) ||
						(tier === 'solid' && flawlessDays === 2 && !flawlessToday)
				).length >= target
			);
		case 'climb':
			return toolsWhere(({ topics }) =>
				topics.some(({ difficulty, tier }) => difficulty === 'medium' && tier !== 'new')
			);
		case 'sweep':
			return toolsWhere(({ topics }) => new Set(topics.map(({ kind }) => kind)).size >= target);
		case 'toolRow':
			return toolsWhere(({ topics }) => topics.some(({ tier }) => isGood(tier)));
		case 'explore':
			return anythingIf(topics.filter(({ tried }) => !tried).length >= target);
		case 'variety':
			return anythingIf(tools.length >= target);
		case 'medium':
			return anythingIf(reached('medium', 'easy'));
		case 'hard':
		case 'hardRow':
			return anythingIf(reached('hard', 'medium'));
		case 'sharpRun':
			// Not before most answers have a chance to be right.
			return anythingIf(topics.filter(({ tier }) => isGood(tier)).length * 2 >= topics.length);
		case 'row':
		case 'volume':
		case 'correct':
		case 'sets':
		case 'run':
			return anythingIf(topics.length > 0);
		case 'boss':
			return bossCourses.map((course) => ({ course }));
	}
}

const sameTopic = (a: QuestTopic | undefined, b: QuestTopic | undefined) =>
	a && b && a.tool === b.tool && a.kind === b.kind && a.difficulty === b.difficulty;

export function pickQuests(
	tools: readonly QuestTool[],
	today: number,
	/** Types of the last time, to have some variety. */
	previous: readonly QuestType[] = [],
	rng: Rng = Math.random,
	/** Those that were already picked for today. */
	kept: readonly Quest[] = [],
	/** Courses with a boss that can be fought. */
	bossCourses: readonly string[] = []
): Quest[] {
	const quests = [...kept];
	const add = (types: readonly QuestType[]) => {
		const options = types
			.filter((type) => !quests.some((quest) => quest.type === type))
			.map((type) => {
				const unused = candidatesFor(type, tools, today, bossCourses).filter(
					({ topic }) => !quests.some((quest) => sameTopic(quest.topic, topic))
				);
				const otherTools = unused.filter((candidate) => {
					const tool = candidate.topic?.tool ?? candidate.tool;
					return !tool || !quests.some((quest) => questTool(quest) === tool);
				});
				return { type, candidates: otherTools.length ? otherTools : unused };
			})
			.filter(({ candidates }) => candidates.length);
		if (!options.length) return;
		const different = options.filter(
			({ type }) => !quests.some((quest) => areAlike(quest.type, type))
		);
		const fresh = different.filter(({ type }) => !previous.includes(type));
		const { type, candidates } = pick(
			rng,
			[fresh, different, options].find((types) => types.length)!
		);
		quests.push({ type, ...pick(rng, candidates), count: 0, done: false });
	};
	for (const group of groups)
		while (
			quests.length < questsPerDay &&
			quests.filter(({ type }) => group.includes(type)).length < questsPerDay / groups.length
		) {
			const before = quests.length;
			add(group);
			if (quests.length === before) break;
		}
	// Nothing is urgent for new users, for example.
	while (quests.length < questsPerDay) {
		const before = quests.length;
		add(groups.flat());
		if (quests.length === before) break;
	}
	return quests;
}

/** A finished exercise, as far as quests and achievements care. */
export interface ExerciseEvent {
	tool: ToolSlug;
	kind: string;
	difficulty: Difficulty;
	correct: boolean;
	/** Correct within the target time. False if the time doesn't matter. */
	quick: boolean;
	/** After the exercise. */
	topic: Topic;
	tier: Tier;
	/** The topic was never tried before. */
	first: boolean;
	/** Completed a flawless set. */
	flawless: boolean;
	/** The topic isn't failing anymore. */
	fixed: boolean;
	/** The topic became solid or mastered. */
	promoted: boolean;
}

/** The quest after a run. */
export function advanceRunQuest(quest: Quest, result: RunResult): Quest {
	const matches = quest.type === 'run' || (quest.type === 'sharpRun' && isSharp(result));
	return matches && !quest.done ? { ...quest, count: 1, done: true } : quest;
}

/** The quest after a victory over a boss. */
export const advanceBossQuest = (quest: Quest): Quest =>
	quest.type === 'boss' && !quest.done ? { ...quest, count: 1, done: true } : quest;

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
	const collect = (matches: boolean, entry: string) => {
		if (!matches) return quest;
		const seen = [...new Set([...(quest.seen ?? []), entry])];
		return counted(seen.length, { seen });
	};
	const about = `${event.tool}:${event.kind}:${event.difficulty}`;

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
		case 'polish':
		case 'correct':
			return countIf(correct);
		case 'medium':
			return countIf(correct && event.difficulty === 'medium');
		case 'hard':
			return countIf(correct && event.difficulty === 'hard');
		case 'quick':
			return countIf(event.quick);
		case 'row':
		case 'toolRow':
			return counted(correct ? quest.count + 1 : 0);
		case 'hardRow':
			return event.difficulty === 'hard' ? counted(correct ? quest.count + 1 : 0) : quest;
		case 'amends':
			return collect(event.fixed, about);
		case 'promote':
			return collect(event.promoted, about);
		case 'explore':
			return collect(event.first, about);
		case 'sets':
			return collect(event.flawless, about);
		case 'climb':
			return collect(correct, event.difficulty);
		case 'sweep':
			return collect(correct, event.kind);
		case 'variety':
			return collect(true, event.tool);
		case 'run':
		case 'sharpRun':
		case 'boss':
			return quest;
	}
}
