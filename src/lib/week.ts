/**
 * Weekly review: what was achieved, what is about to fade, and whether the pace is enough for the
 * exam. Pure functions. Weeks start on Monday, and days are numbered as in `planner.ts`.
 */
import { tools, type ToolSlug } from './catalog';
import { weekday } from './planner';
import type { TopicSummary } from './quests';
import { levels, type Difficulty } from './trainer/exercise';

const sunday = 6;

/** Monday of the week to look back on. On Mondays, that is still the last week. */
export const reviewedWeek = (today: number) => today - (weekday(today) || 7);

/** The review is suggested on Sunday, and on Monday for those who missed it. */
export const isReviewDay = (today: number) => weekday(today) === sunday || weekday(today) === 0;

/** A topic that reached a better tier. */
export interface Promotion {
	day: number;
	tool: ToolSlug;
	kind: string;
	/** Display name of the kind. */
	name: string;
	difficulty: Difficulty;
	tier: 'solid' | 'mastered';
}

/** Topics that reached a tier in the week, the best first, and each one only once. */
export function promotedIn(all: readonly Promotion[], monday: number): Promotion[] {
	const inWeek = all
		.filter(({ day }) => day >= monday && day < monday + 7)
		.toSorted((a, b) => Number(b.tier === 'mastered') - Number(a.tier === 'mastered'));
	return inWeek.filter(
		(promotion, index) =>
			inWeek.findIndex(
				({ tool, kind, difficulty }) =>
					tool === promotion.tool && kind === promotion.kind && difficulty === promotion.difficulty
			) === index
	);
}

type Fading = Pick<TopicSummary, 'tier' | 'lastDay'>;

/** A solid or mastered topic that loses its tier within a week. */
export const fadesSoon = ({ tier, lastDay }: Fading, today: number) =>
	(tier === 'mastered' || tier === 'solid') && lastDay !== undefined && lastDay < today + 7;

/** The most urgent first. */
export const fadingSoon = <T extends Fading>(topics: readonly T[], today: number) =>
	topics.filter((topic) => fadesSoon(topic, today)).toSorted((a, b) => a.lastDay! - b.lastDay!);

export type PaceState = 'unreachable' | 'ahead' | 'behind' | 'unknown';

/** Compares the exercises per learning day of the week with those needed from now on. */
export function paceState(
	exercises: number,
	/** Learning days of the week so far. */
	learningDays: number,
	needed: { exercises: number; reachable: boolean }
): PaceState {
	if (!needed.reachable) return 'unreachable';
	if (!learningDays) return 'unknown';
	return exercises / learningDays >= needed.exercises ? 'ahead' : 'behind';
}

export function parsePromotions(stored: unknown): Promotion[] {
	if (!Array.isArray(stored)) return [];
	return stored.filter((value): value is Promotion => {
		const { day, tool, kind, name, difficulty, tier } = (value ?? {}) as Partial<Promotion>;
		return (
			Number.isSafeInteger(day) &&
			typeof tool === 'string' &&
			Object.hasOwn(tools, tool) &&
			typeof kind === 'string' &&
			typeof name === 'string' &&
			levels.some((level) => level === difficulty) &&
			(tier === 'solid' || tier === 'mastered')
		);
	});
}
