import { expect, it } from 'vitest';
import { formatDay, parseDay } from './planner';
import {
	fadingSoon,
	isReviewDay,
	paceState,
	parsePromotions,
	promotedIn,
	reviewedWeek,
	type Promotion
} from './week';

const monday = parseDay('2027-01-04')!;
const promotion = (changes: Partial<Promotion> = {}): Promotion => ({
	day: monday,
	tool: 'http-quiz',
	kind: 'versions',
	name: 'Versions',
	difficulty: 'easy',
	tier: 'solid',
	...changes
});

it('looks back on the current week, and on Mondays on the last one', () => {
	expect(reviewedWeek(monday)).toBe(monday - 7);
	expect(reviewedWeek(monday + 1)).toBe(monday);
	expect(reviewedWeek(monday + 6)).toBe(monday);
	const days = Array.from({ length: 7 }, (_, index) => monday + index).filter(isReviewDay);
	expect(days.map((day) => formatDay(day, { weekday: 'short' }))).toEqual(['Mon', 'Sun']);
});

it('lists every promoted topic once, with its best tier', () => {
	const all = [
		promotion({ day: monday - 1, kind: 'before' }),
		promotion(),
		promotion({ kind: 'other', day: monday + 6 }),
		promotion({ tier: 'mastered', day: monday + 2 }),
		promotion({ day: monday + 7, kind: 'after' })
	];
	expect(promotedIn(all, monday).map(({ kind, tier }) => [kind, tier])).toEqual([
		['versions', 'mastered'],
		['other', 'solid']
	]);
});

it('warns about good topics that fade within a week', () => {
	const topics = [
		{ tier: 'mastered', lastDay: 106 },
		{ tier: 'solid', lastDay: 100 },
		{ tier: 'solid', lastDay: 107 },
		{ tier: 'progress', lastDay: 101 },
		{ tier: 'new' }
	] satisfies Parameters<typeof fadingSoon>[0];
	expect(fadingSoon(topics, 100).map(({ lastDay }) => lastDay)).toEqual([100, 106]);
});

it('compares the pace with what the exam needs', () => {
	const needed = { exercises: 50, reachable: true };
	expect(paceState(250, 5, needed)).toBe('ahead');
	expect(paceState(249, 5, needed)).toBe('behind');
	expect(paceState(0, 0, needed)).toBe('unknown');
	expect(paceState(900, 5, { ...needed, reachable: false })).toBe('unreachable');
});

it('drops invalid promotions', () => {
	expect(parsePromotions([promotion(), null, promotion({ tool: 'x' as 'http-quiz' })])).toEqual([
		promotion()
	]);
	expect(parsePromotions({})).toEqual([]);
});
