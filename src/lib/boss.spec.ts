import { describe, expect, it } from 'vitest';
import {
	bossQuestions,
	bossRanks,
	bossStars,
	bossState,
	bossTime,
	parseFights,
	planBoss,
	type BossFight
} from './boss';
import type { Tier } from './mastery';
import type { TopicSummary } from './quests';
import { levels } from './trainer/exercise';

const group = { slug: 'transport', tools: ['tcp-trainer' as const] };
const topic = (kind: string, index: number, tier: Tier): TopicSummary => ({
	kind,
	name: kind,
	difficulty: levels[index % 3],
	tier,
	tried: true,
	weak: false,
	practicedToday: false,
	flawlessToday: false,
	flawlessDays: 0,
	missing: 0,
	target: 60_000
});
const tools = (...tiers: Tier[]) => [
	{ tool: 'tcp-trainer' as const, topics: tiers.map((tier, i) => topic(`k${i}`, i, tier)) },
	{ tool: 'http-quiz' as const, topics: [topic('other', 2, 'new')] }
];
const fight = (changes: Partial<BossFight> = {}): BossFight => ({
	day: 5,
	course: 'rvs',
	group: 'transport',
	rank: 'bronze',
	hits: 7,
	time: 1000,
	won: true,
	...changes
});
const state = (tiers: Tier[], fights: BossFight[] = [], today = 6) =>
	bossState('rvs', group, tools(...tiers), fights, today);

describe('appearance', () => {
	it('needs all topics of its own group to be solid', () => {
		expect(state(['mastered', 'solid', 'progress'])).toMatchObject({
			solid: 2,
			total: 3,
			unlocked: false,
			ready: false
		});
		expect(state(['mastered', 'solid', 'solid'])).toMatchObject({ ready: true, rank: 'bronze' });
	});

	it('stays after a fight, even if topics are lost in it', () => {
		expect(state(['progress'], [fight({ won: false })])).toMatchObject({
			ready: true,
			beaten: undefined,
			rank: 'bronze'
		});
		expect(state(['progress'], [fight({ group: 'other' })]).unlocked).toBe(false);
	});

	it('comes back stronger on the next day, up to the last rank', () => {
		expect(state(['solid'], [fight()], 5)).toMatchObject({ ready: false, beatenToday: true });
		expect(state(['solid'], [fight()])).toMatchObject({
			ready: true,
			beaten: 'bronze',
			rank: 'silver'
		});
		expect(state(['solid'], [fight({ rank: 'diamond' })])).toMatchObject({
			beaten: 'diamond',
			rank: 'diamond'
		});
	});
});

it('asks hard questions of the group, and repeats topics only if there are too few', () => {
	const few = planBoss(group, tools('solid', 'solid', 'solid', 'solid', 'solid', 'solid'));
	expect(few).toHaveLength(bossQuestions);
	expect(few.every(({ difficulty, tool }) => difficulty === 'hard' && tool === 'tcp-trainer')).toBe(
		true
	);
	expect(few.filter(({ kind }) => kind === 'k2')).toHaveLength(bossQuestions / 2);
	const many = planBoss(group, tools(...Array.from({ length: 36 }, () => 'solid' as const)));
	expect(new Set(many.map(({ kind }) => kind)).size).toBe(bossQuestions);
	expect(planBoss({ tools: [] }, tools('solid'))).toEqual([]);
	expect(bossTime(few, 'bronze')).toBe(15 * 60_000);
});

it('earns more on each rank, and the full reward only once', () => {
	const ranks = Object.values(bossRanks);
	for (const [index, rank] of ranks.slice(1).entries()) {
		expect(rank.stars).toBeGreaterThan(ranks[index].stars);
		expect(rank.health).toBeGreaterThanOrEqual(ranks[index].health);
		expect(rank.time).toBeLessThanOrEqual(ranks[index].time);
	}
	const last = fight({ rank: 'diamond' });
	expect(bossStars(last, [fight()])).toBe(80);
	expect(bossStars(last, [last])).toBe(5);
	expect(bossStars(last, [fight({ rank: 'diamond', group: 'other' })])).toBe(80);
	expect(bossStars(fight({ won: false }), [])).toBe(0);
});

it('ignores invalid fights', () => {
	const valid = fight();
	expect(parseFights([valid, { ...valid, rank: 'wood' }, { ...valid, day: -1 }, null])).toEqual([
		valid
	]);
	expect(parseFights('nope')).toEqual([]);
});
