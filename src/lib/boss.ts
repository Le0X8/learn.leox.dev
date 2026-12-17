/**
 * Boss fights: every group of a course has a boss, which appears once all its topics are solid. Pure
 * functions, see `bosses.svelte.ts` for the saved fights and `boss-session.svelte.ts` for one in progress.
 */
import { medals, type Medal } from './achievements';
import type { ToolGroup, ToolSlug } from './catalog';
import type { QuestTool } from './quests';
import type { RunQuestion } from './runs';
import { shuffle, type Rng } from './trainer/exercise';

export const bossQuestions = 10;

interface Rank {
	/** Correct answers it takes to win. */
	health: number;
	/** Share of the usual target time of all questions. */
	time: number;
	stars: number;
}

/** A boss comes back stronger after every victory. */
export const bossRanks: Readonly<Record<Medal, Rank>> = {
	bronze: { health: 7, time: 1.5, stars: 5 },
	silver: { health: 8, time: 1.25, stars: 10 },
	gold: { health: 8, time: 1, stars: 20 },
	platinum: { health: 9, time: 1, stars: 40 },
	diamond: { health: 10, time: 1, stars: 80 }
};
/** For beating a boss that already has the last rank. */
const rematchStars = 5;

export interface BossFight {
	/** As in `planner.ts`. */
	day: number;
	course: string;
	/** Slug of the group. */
	group: string;
	rank: Medal;
	/** Correct answers. */
	hits: number;
	/** Milliseconds it took to answer. */
	time: number;
	won: boolean;
}

type Opponent = Pick<BossFight, 'course' | 'group'>;
const isAbout =
	({ course, group }: Opponent) =>
	(fight: BossFight) =>
		fight.course === course && fight.group === group;

/** Stars for a fight, given those before it. */
export function bossStars(fight: BossFight, before: readonly BossFight[]): number {
	if (!fight.won) return 0;
	const again = before.filter(isAbout(fight)).some(({ won, rank }) => won && rank === fight.rank);
	return again ? rematchStars : bossRanks[fight.rank].stars;
}

type GroupTool = Pick<QuestTool, 'tool' | 'topics'>;

export interface BossState {
	/** Topics of the group that are solid or mastered. */
	solid: number;
	total: number;
	/** Stays true once there was a fight, even if topics fade or are lost in it. */
	unlocked: boolean;
	/** The best rank it was beaten on. */
	beaten?: Medal;
	/** The rank of the next fight. */
	rank: Medal;
	/** It only comes back on the next day. */
	beatenToday: boolean;
	ready: boolean;
}

export function bossState(
	course: string,
	group: Pick<ToolGroup, 'slug' | 'tools'>,
	/** May contain tools of other groups. */
	tools: readonly GroupTool[],
	fights: readonly BossFight[],
	today: number
): BossState {
	const topics = tools.filter(({ tool }) => group.tools.includes(tool)).flatMap((t) => t.topics);
	const solid = topics.filter(({ tier }) => tier === 'solid' || tier === 'mastered').length;
	const own = fights.filter(isAbout({ course, group: group.slug }));
	const wins = own.filter(({ won }) => won);
	const best = Math.max(-1, ...wins.map(({ rank }) => medals.indexOf(rank)));
	const unlocked = own.length > 0 || (topics.length > 0 && solid === topics.length);
	const beatenToday = wins.some(({ day }) => day === today);
	return {
		solid,
		total: topics.length,
		unlocked,
		beaten: medals[best],
		rank: medals[Math.min(best + 1, medals.length - 1)],
		beatenToday,
		ready: unlocked && !beatenToday
	};
}

/** Hard questions of the group. No topic comes up twice before all of them did. */
export function planBoss(
	group: { tools: readonly ToolSlug[] },
	tools: readonly GroupTool[],
	rng: Rng = Math.random
): RunQuestion[] {
	const topics = tools
		.filter(({ tool }) => group.tools.includes(tool))
		.flatMap(({ tool, topics }) =>
			topics
				.filter(({ difficulty }) => difficulty === 'hard')
				.map(({ kind, name, difficulty, target }) => ({ tool, kind, name, difficulty, target }))
		);
	const questions: RunQuestion[] = [];
	while (topics.length && questions.length < bossQuestions)
		questions.push(...shuffle(rng, topics).slice(0, bossQuestions - questions.length));
	return questions;
}

export const bossTime = (questions: readonly Pick<RunQuestion, 'target'>[], rank: Medal) =>
	Math.round(questions.reduce((sum, { target }) => sum + target, 0) * bossRanks[rank].time);

export function parseFights(stored: unknown): BossFight[] {
	if (!Array.isArray(stored)) return [];
	const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
	return stored.filter((value): value is BossFight => {
		const { day, course, group, rank, hits, time, won } = (value ?? {}) as Partial<BossFight>;
		return (
			[day, hits, time].every(isCount) &&
			typeof course === 'string' &&
			typeof group === 'string' &&
			medals.some((medal) => medal === rank) &&
			typeof won === 'boolean'
		);
	});
}
