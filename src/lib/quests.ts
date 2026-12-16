/** Three small tasks per day, picked from what the user needs to practice. Pure functions, see `daily.svelte.ts`. */
import type { ToolSlug } from './catalog';
import { isWeak, type Tier, type Topic } from './mastery';
import { pick, type Difficulty, type Rng } from './trainer/exercise';

export const questTypes = ['fix', 'rescue', 'flawless', 'try'] as const;
export type QuestType = (typeof questTypes)[number];

export interface Quest {
	type: QuestType;
	tool: ToolSlug;
	/** Exercise kind, which is the topic together with the difficulty. */
	kind: string;
	/** Display name of the kind. */
	name: string;
	difficulty: Difficulty;
	done: boolean;
}

export const questTitles: Record<QuestType, string> = {
	fix: 'Get a failing topic back on track',
	rescue: 'Refresh a topic before it fades',
	flawless: 'Finish a flawless set',
	try: 'Try something new'
};

export interface TopicSummary {
	kind: string;
	name: string;
	difficulty: Difficulty;
	tier: Tier;
	weak: boolean;
	practicedToday: boolean;
	flawlessToday: boolean;
	/** The last day before it drops a tier without practice. Missing if it has none to lose. */
	lastDay?: number;
}

export const questsPerDay = 3;

/** Topics that fade within this many days are worth rescuing. */
const rescueDays = 3;

export function pickQuests(
	tools: readonly { tool: ToolSlug; topics: readonly TopicSummary[] }[],
	today: number,
	rng: Rng = Math.random
): Quest[] {
	const topics = tools.flatMap(({ tool, topics }) => topics.map((topic) => ({ tool, ...topic })));
	type Candidate = (typeof topics)[number];

	const untouched = topics.filter(({ tier }) => tier === 'new');
	const easy = untouched.filter(({ difficulty }) => difficulty === 'easy');
	const fresh = easy.length ? easy : untouched;
	const started = topics.filter(
		({ tier, weak, flawlessToday }) =>
			(tier === 'progress' || tier === 'solid') && !weak && !flawlessToday
	);
	const pools: Record<QuestType, Candidate[]> = {
		fix: topics.filter(({ weak }) => weak),
		rescue: topics.filter(
			({ lastDay, weak, practicedToday }) =>
				lastDay !== undefined && !weak && !practicedToday && lastDay - today <= rescueDays
		),
		flawless: started.length ? started : fresh,
		try: fresh
	};

	const quests: Quest[] = [];
	for (const type of [...questTypes, 'flawless', 'try', 'fix', 'rescue'] as const) {
		if (quests.length === questsPerDay) break;
		const unused = pools[type].filter(
			({ tool, kind, difficulty }) =>
				!quests.some(
					(quest) => quest.tool === tool && quest.kind === kind && quest.difficulty === difficulty
				)
		);
		const otherTools = unused.filter(({ tool }) => !quests.some((quest) => quest.tool === tool));
		const options = otherTools.length ? otherTools : unused;
		if (!options.length) continue;
		const { tool, kind, name, difficulty } = pick(rng, options);
		quests.push({ type, tool, kind, name, difficulty, done: false });
	}
	return quests;
}

export function isFulfilled(
	type: QuestType,
	{ review, recent, flawlessDays }: Pick<Topic, 'review' | 'recent' | 'flawlessDays'>,
	today: number
): boolean {
	if (type === 'flawless') return flawlessDays.includes(today);
	if (review?.day !== today) return false;
	return type === 'fix' ? !isWeak({ recent }) : recent.at(-1) === true;
}
