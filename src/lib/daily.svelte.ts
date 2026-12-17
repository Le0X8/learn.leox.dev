/** What is up today: courses, goal, quests, and what there is to celebrate after an exercise. */
import { untrack } from 'svelte';
import {
	allQuestsStars,
	goalText,
	isSecret,
	leveled,
	medals,
	medalStars,
	questStars,
	ringStyles,
	secrets,
	secretStars,
	type Medal,
	type RingStyle
} from './achievements';
import { achievements } from './achievements.svelte';
import { bossState, bossStars, bossQuestions, type BossFight } from './boss';
import { bosses } from './bosses.svelte';
import { courses, findCourse, tools, type ToolSlug } from './catalog';
import {
	courseProgress,
	loadCourseSummaries,
	mostStruggling,
	type CourseProgress,
	type CourseSummaries
} from './course-progress';
import { examStars, gradeOf, hasPassed, type ExamResult } from './exam';
import { favorites } from './favorites.svelte';
import { daysPerFreeze, goalFor } from './habit';
import { habit } from './habit.svelte';
import { isWeak, tiers, untilSolid, type Tier } from './mastery';
import { suggestPace } from './pacing';
import { Persisted } from './persisted.svelte';
import { currentDay, currentHour, parseDay, planDays } from './planner';
import { lastDays, noAttempts } from './practice';
import {
	advanceBossQuest,
	advanceQuest,
	advanceRunQuest,
	pickQuests,
	questTypes,
	questsPerDay,
	rescueDays,
	type ExerciseEvent,
	type Quest,
	type QuestType
} from './quests';
import { isOverclocked, runLength, runStars, runTypes, type RunResult } from './runs';
import { runs } from './runs.svelte';
import { schedule } from './schedule.svelte';
import { levels } from './trainer/exercise';
import { weeks } from './week.svelte';
import type { TopicState } from './trainer/state.svelte';

/** How much to do per learning day until the exam of a course; undefined if there is none ahead. */
export function examPace(course: string, progress: CourseProgress | undefined, today: number) {
	const exam = schedule.current.exams.find((exam) => exam.course === course)?.day;
	if (exam === undefined || exam < today) return undefined;
	/** From today to the day before the exam. */
	const learningDays = planDays(schedule.current, today, exam - today)
		.filter(({ courses }) => courses.includes(course))
		.map(({ day }) => day);
	const isLearningDay = learningDays[0] === today;
	const attempts = progress && isLearningDay ? lastDays(progress.days, 1)[0] : noAttempts;
	const forSolid = findCourse(course)?.presentation !== undefined;
	return {
		exam,
		daysLeft: exam - today,
		learningDays,
		isLearningDay,
		attempts,
		/** Presentations don't need more than solid topics. */
		forSolid,
		pace:
			progress &&
			suggestPace(
				forSolid ? untilSolid(progress.remaining) : progress.remaining,
				learningDays,
				exam - 1,
				attempts
			)
	};
}

/** The planned courses, or else the one the user struggles with the most. */
export function todaysCourses(summaries: readonly CourseSummaries[], today: number) {
	const plan = planDays(schedule.current, today, 1)[0];
	const candidates = summaries
		.filter(({ course }) => favorites.has(course.slug))
		.map((entry) => ({ ...entry, progress: courseProgress(entry) }));
	const planned = candidates.filter(({ course }) => plan.courses.includes(course.slug));
	const fallback = planned.length ? undefined : mostStruggling(candidates);
	return { plan, fallback, shown: fallback ? [fallback] : planned };
}

type TodaysCourses = ReturnType<typeof todaysCourses>['shown'];

export function dailyGoal(shown: TodaysCourses, today: number): number {
	const paces = shown.flatMap(({ course, progress }) => {
		const { isLearningDay, pace } = examPace(course.slug, progress, today) ?? {};
		return isLearningDay && pace ? [pace.exercises] : [];
	});
	return goalFor(paces);
}

/** The bosses of a course, in the order of its groups. */
export function courseBosses({ course, tools }: CourseSummaries, today: number) {
	const summaries = tools.map(({ tool, summarize }) => ({ tool, topics: summarize().topics }));
	return course.groups.map((group) => ({
		group,
		...bossState(course.slug, group, summaries, bosses.fights, today)
	}));
}

const readyBosses = (entry: CourseSummaries, today: number) =>
	courseBosses(entry, today).filter(({ ready }) => ready);

const isTool = (value: unknown): value is ToolSlug =>
	typeof value === 'string' && Object.hasOwn(tools, value);

/** Undefined for anything that isn't a quest, also of older versions. They only last a day anyway. */
function parseQuest(value: unknown): Quest | undefined {
	const { type, tool, topic, course, count, seen, done } = (value ?? {}) as Partial<
		Record<keyof Quest, unknown>
	>;
	if (typeof type !== 'string' || !Object.hasOwn(questTypes, type)) return undefined;
	const quest: Quest = {
		type: type as QuestType,
		count: Number.isSafeInteger(count) ? (count as number) : 0,
		done: done === true,
		seen: Array.isArray(seen) ? seen.filter((entry) => typeof entry === 'string') : []
	};
	const { scope } = questTypes[quest.type];
	if (scope === 'tool') return isTool(tool) ? { ...quest, tool } : undefined;
	if (scope === 'topic') {
		const about = (topic ?? {}) as Partial<NonNullable<Quest['topic']>>;
		const valid =
			isTool(about.tool) &&
			typeof about.kind === 'string' &&
			typeof about.name === 'string' &&
			levels.some((level) => level === about.difficulty);
		return valid ? { ...quest, topic: about as NonNullable<Quest['topic']> } : undefined;
	}
	if (scope === 'boss')
		return typeof course === 'string' && findCourse(course) ? { ...quest, course } : undefined;
	return quest;
}

interface StoredQuests {
	day: number;
	items: Quest[];
	/** All quests of the day were picked. Earlier versions only had three. */
	complete: boolean;
}

const storedQuests = new Persisted<StoredQuests>('quests', (value) => {
	const { day, items, complete } = (value ?? {}) as Partial<Record<keyof StoredQuests, unknown>>;
	return {
		day: Number.isSafeInteger(day) ? (day as number) : 0,
		items: Array.isArray(items) ? items.flatMap((item) => parseQuest(item) ?? []) : [],
		complete: complete === true
	};
});

export const quests = {
	on(today: number): readonly Quest[] {
		return storedQuests.current.day === today ? storedQuests.current.items : [];
	},
	/** Picks the quests of today, unless there are some already. They stay the same all day. */
	ensure(shown: TodaysCourses, today: number) {
		// Without a bookmarked course, there would be almost nothing to choose from for the rest of the day.
		if (!shown.length) return;
		untrack(() => {
			const kept = this.on(today);
			if (kept.length && (storedQuests.current.complete || kept.length >= questsPerDay)) return;
			// A tool may be linked from several courses.
			const candidates = shown
				.flatMap((course) => course.tools)
				.filter(({ tool }, index, all) => all.findIndex((other) => other.tool === tool) === index)
				.map(({ tool, summarize }) => {
					const { topics, days } = summarize();
					const lastUsed = parseDay(Object.keys(days).at(-1) ?? '');
					return { tool, topics, lastUsed };
				});
			const previous = kept.length ? [] : storedQuests.current.items.map(({ type }) => type);
			const items = pickQuests(
				candidates,
				today,
				previous,
				Math.random,
				kept,
				shown.filter((entry) => readyBosses(entry, today).length).map(({ course }) => course.slug)
			);
			if (items.length) storedQuests.current = { day: today, items, complete: true };
		});
	},
	/** Returns the quests that were finished by this exercise. */
	advance(event: ExerciseEvent): Quest[] {
		const today = currentDay();
		return this.change(today, (quest) => advanceQuest(quest, event, today));
	},
	beatBoss(day: number): Quest[] {
		return this.change(day, advanceBossQuest);
	},
	finishRun(result: RunResult): Quest[] {
		return this.change(result.day, (quest) => advanceRunQuest(quest, result));
	},
	/** How many are still open. */
	left(today: number): number {
		return this.on(today).filter(({ done }) => !done).length;
	},
	/** Returns the quests that are finished now. */
	change(today: number, advance: (quest: Quest) => Quest): Quest[] {
		const before = this.on(today);
		const items = before.map(advance);
		if (items.some((quest, index) => quest !== before[index]))
			storedQuests.current = { ...storedQuests.current, items };
		return items.filter(({ done }, index) => done && !before[index].done);
	}
};

/** Only loaded on tool pages, after the tool itself. */
let summaries = $state.raw<CourseSummaries[]>();

export const daily = {
	async load() {
		summaries ??= await Promise.all(courses.map(loadCourseSummaries));
		const today = currentDay();
		quests.ensure(todaysCourses(summaries, today).shown, today);
		untrack(() => achievements.update(summaries!));
	},
	/** Undefined until everything is loaded, and without a bookmarked course. */
	goal(today: number): number | undefined {
		const { shown } = todaysCourses(summaries ?? [], today);
		return shown.length ? dailyGoal(shown, today) : undefined;
	}
};

export interface Reward {
	type:
		| 'mastered'
		| 'solid'
		| 'run'
		| 'boss'
		| 'exam'
		| 'quest'
		| 'streak'
		| 'goal'
		| 'achievement'
		| 'ring';
	title: string;
	description?: string;
	/** For the types `achievement` and `boss`. Secret achievements have no medal. */
	medal?: Medal;
}

/** How many topics of the courses with this tool are on this tier or a better one. */
function tierCount(tool: string, tier: Tier): string | undefined {
	const course = summaries?.find(({ tools }) => tools.some((entry) => entry.tool === tool));
	if (!course) return undefined;
	const { tiers: counts, total } = courseProgress(course);
	const reached = tiers
		.slice(0, tiers.indexOf(tier) + 1)
		.reduce((sum, better) => sum + counts[better], 0);
	return tier === 'mastered'
		? `${reached} of ${total} topics mastered`
		: `${reached} of ${total} topics solid or better`;
}

/** Bosses that only waited for this tool. */
const newBosses = (tool: ToolSlug, today: number): Reward[] =>
	(summaries ?? []).flatMap((entry) =>
		readyBosses(entry, today)
			.filter(({ group }) => group.tools.includes(tool))
			// Those that were fought before are no news.
			.filter(
				({ group }) =>
					!bosses.fights.some(
						(fight) => fight.course === entry.course.slug && fight.group === group.slug
					)
			)
			.map(({ group }) => ({
				type: 'boss',
				title: `${group.boss.name} appeared`,
				description: `${group.title} is solid, so you can fight its boss on the course page`
			}))
	);

/** Call this after an exercise was recorded. Returns what it achieved, the best first. */
export function finishExercise(
	exercise: Pick<ExerciseEvent, 'tool' | 'kind' | 'difficulty' | 'correct' | 'quick'> & {
		/** Share of the target time it took. */
		speed: number;
	},
	/** Display name of the topic. */
	name: string,
	before: TopicState,
	after: TopicState
): Reward[] {
	const { tool, kind, difficulty } = exercise;
	const today = currentDay();
	const rewards: Reward[] = [];
	const { tier } = after;
	const promoted =
		tiers.indexOf(tier) < tiers.indexOf(before.tier) && (tier === 'mastered' || tier === 'solid');
	if (promoted) {
		weeks.promote({ day: today, tool, kind, name, difficulty, tier });
		rewards.push({
			type: tier,
			title: `${name} is ${tier}`,
			description: tierCount(tool, tier)
		});
		if (before.tier !== 'solid') rewards.push(...newBosses(tool, today));
	}

	const count = habit.record();
	const { learningDay, minimum, streak, goalReached, lastDay } = habit.on(today);
	const goal = daily.goal(today);
	const reachedGoal = goal !== undefined && count >= goal && !goalReached;
	if (reachedGoal) {
		habit.finishGoal();
		rewards.push({
			type: 'goal',
			title: 'Daily goal reached',
			description: `${count} exercises today`
		});
	}
	if (learningDay && count === minimum)
		rewards.push({
			type: 'streak',
			title: `${streak.current} learning ${streak.current === 1 ? 'day' : 'days'} in a row`,
			description:
				streak.current % daysPerFreeze === 0
					? 'You earned a freeze, which saves your streak on a missed day'
					: 'Your streak is safe for today'
		});

	const first = !before.topic.recent.length;
	const flawless =
		after.topic.flawlessDays.includes(today) && !before.topic.flawlessDays.includes(today);
	const fixed = isWeak(before.topic) && !isWeak(after.topic);
	const finished = quests.advance({
		...exercise,
		topic: after.topic,
		tier,
		first,
		flawless,
		fixed,
		promoted
	});
	const rings = achievements.rings;
	rewards.push(...questRewards(finished, today));
	achievements.count({
		tool,
		topic: `${tool}:${kind}:${difficulty}`,
		difficulty,
		correct: exercise.correct,
		quick: exercise.quick,
		speed: exercise.speed,
		day: today,
		hour: currentHour(),
		lastDay,
		flawless,
		fixed,
		rescued:
			exercise.correct &&
			before.lastDay !== undefined &&
			before.topic.review?.day !== today &&
			before.lastDay - today <= rescueDays,
		goal: reachedGoal,
		quests: finished.length,
		board: finished.length > 0 && quests.left(today) === 0
	});
	rewards.push(...achievementRewards(rings));
	return rewards;
}

/** Stars of finished quests, without doubling them. */
const starsOf = (count: number, board: boolean) =>
	count * questStars + (board ? allQuestsStars : 0);

/** The normal stars follow from the numbers in `Stats`; this adds the second ones, if there are any. */
function questRewards(finished: readonly Quest[], today: number): Reward[] {
	const left = quests.left(today);
	const factor = runs.overclocked(today) ? 2 : 1;
	achievements.addStars((factor - 1) * starsOf(finished.length, finished.length > 0 && !left));
	return finished.map((quest, index) => {
		const last = !left && index === finished.length - 1;
		const stars = factor * starsOf(1, last);
		return {
			type: 'quest',
			title: `Quest done: ${questTypes[quest.type].title}`,
			description: `+${stars} ${stars === 1 ? 'star' : 'stars'}, ${last ? 'all quests of today are done' : `${left} more today`}`
		};
	});
}

/** New levels, secrets and ring styles. */
function achievementRewards(ringsBefore: readonly RingStyle[]): Reward[] {
	const rewards: Reward[] = [];
	// Not loaded yet right after opening a tool; then they are found when it is.
	if (summaries)
		for (const id of achievements.update(summaries)) {
			const level = achievements.earned[id]!;
			const stars = isSecret(id) ? secretStars : medalStars[level - 1];
			rewards.push({
				type: 'achievement',
				title: isSecret(id) ? `Secret found: ${secrets[id].title}` : leveled[id].title,
				description: isSecret(id)
					? `${secrets[id].goal}, +${stars} stars`
					: `${goalText(id, leveled[id].levels[level - 1])}, +${stars} stars`,
				medal: isSecret(id) ? undefined : medals[level - 1]
			});
		}
	for (const id of achievements.rings.filter((id) => !ringsBefore.includes(id)))
		rewards.push({
			type: 'ring',
			title: `New ring style: ${ringStyles[id].name}`,
			description: 'Choose it on the achievements page'
		});
	return rewards;
}

/** Call this after the last answer of a run. Saves the result and returns what it achieved. */
export function finishRun(result: RunResult): Reward[] {
	const { day } = result;
	const rings = achievements.rings;
	const wasOverclocked = runs.overclocked(day);
	const doneBefore = quests.on(day).filter(({ done }) => done).length;
	const boardBefore = doneBefore > 0 && !quests.left(day);
	runs.add(result);
	achievements.addStars(runStars(result));
	// Also doubles what was done before the run, so that the order doesn't matter.
	if (!wasOverclocked && runs.overclocked(day))
		achievements.addStars(starsOf(doneBefore, boardBefore));

	const finished = quests.finishRun(result);
	const rewards: Reward[] = [
		{
			type: 'run',
			title: isOverclocked(result)
				? `Overclocked: ${runTypes[result.type].title}`
				: `${runTypes[result.type].title} finished`,
			description: `${result.correct} of ${runLength} correct, +${runStars(result)} stars`
		},
		...questRewards(finished, day)
	];
	achievements.countQuests(finished.length, finished.length > 0 && !quests.left(day));
	achievements.countRun(result);
	rewards.push(...achievementRewards(rings));
	return rewards;
}

/** Call this as soon as a boss fight is decided. Saves it and returns what it achieved. */
export function finishBoss(fight: BossFight): Reward[] {
	const rings = achievements.rings;
	const stars = bossStars(fight, bosses.fights);
	bosses.add(fight);
	if (!fight.won) return [];
	const { day, course, group, rank, hits } = fight;
	const boss = findCourse(course)?.groups.find(({ slug }) => slug === group)?.boss;
	achievements.addStars(stars);
	const finished = quests.beatBoss(day);
	const rewards: Reward[] = [
		{
			type: 'boss',
			title: `${boss?.name ?? 'Boss'} defeated`,
			description: `${hits} of ${bossQuestions} questions correct, +${stars} stars`,
			medal: rank
		},
		...questRewards(finished, day)
	];
	achievements.countQuests(finished.length, finished.length > 0 && !quests.left(day));
	rewards.push(...achievementRewards(rings));
	return rewards;
}

/** An exam achieves a lot at once, so only the best of it is shown. */
const examRewards: readonly Reward['type'][] = ['exam', 'achievement', 'ring', 'goal', 'quest'];
const shownExamRewards = 5;

/** Call this after the answers of an exam were recorded, with what they achieved. */
export function finishExam(
	result: ExamResult,
	/** Only the first one of a day earns stars. */
	isFirst: boolean,
	earned: readonly Reward[]
): Reward[] {
	const rings = achievements.rings;
	const grade = gradeOf(result.points, result.total);
	const stars = isFirst ? examStars(grade) : 0;
	achievements.addStars(stars);
	const exam: Reward = {
		type: 'exam',
		title: hasPassed(grade) ? `Mock exam passed: ${grade}` : 'Mock exam handed in',
		description: `${result.points} of ${result.total} points${stars ? `, +${stars} stars` : ''}`
	};
	return [exam, ...earned, ...achievementRewards(rings)]
		.filter(({ type }) => examRewards.includes(type))
		.toSorted((a, b) => examRewards.indexOf(a.type) - examRewards.indexOf(b.type))
		.slice(0, shownExamRewards);
}
