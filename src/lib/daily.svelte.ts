/** What is up today: courses, goal, quests, and what there is to celebrate after an exercise. */
import { untrack } from 'svelte';
import { courses, tools, type ToolSlug } from './catalog';
import {
	courseProgress,
	loadCourseSummaries,
	mostStruggling,
	type CourseProgress,
	type CourseSummaries
} from './course-progress';
import { favorites } from './favorites.svelte';
import { daysPerFreeze, goalFor, minimumGoal } from './habit';
import { habit } from './habit.svelte';
import { tiers, type Tier, type Topic } from './mastery';
import { suggestPace } from './pacing';
import { Persisted } from './persisted.svelte';
import { currentDay, planDays } from './planner';
import { lastDays, noAttempts } from './practice';
import { isFulfilled, pickQuests, questTitles, questTypes, type Quest } from './quests';
import { schedule } from './schedule.svelte';
import { levels, type Difficulty } from './trainer/exercise';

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
	return {
		exam,
		daysLeft: exam - today,
		learningDays,
		isLearningDay,
		attempts,
		pace: progress && suggestPace(progress.remaining, learningDays, exam - 1, attempts)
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

const isQuest = (value: unknown): value is Quest => {
	const { type, tool, kind, name, difficulty } = (value ?? {}) as Partial<Quest>;
	return (
		questTypes.some((other) => other === type) &&
		typeof tool === 'string' &&
		Object.hasOwn(tools, tool) &&
		typeof kind === 'string' &&
		typeof name === 'string' &&
		levels.some((level) => level === difficulty)
	);
};

const storedQuests = new Persisted<{ day: number; items: Quest[] }>('quests', (value) => {
	const { day, items } = (value ?? {}) as { day?: unknown; items?: unknown };
	return {
		day: Number.isSafeInteger(day) ? (day as number) : 0,
		items: Array.isArray(items)
			? items.filter(isQuest).map((quest) => ({ ...quest, done: quest.done === true }))
			: []
	};
});

export const quests = {
	on(today: number): readonly Quest[] {
		return storedQuests.current.day === today ? storedQuests.current.items : [];
	},
	/** Picks the quests of today, unless there are some already. They stay the same all day. */
	ensure(shown: TodaysCourses, today: number) {
		untrack(() => {
			if (this.on(today).length) return;
			// A tool may be linked from several courses.
			const candidates = shown
				.flatMap((course) => course.tools)
				.filter(({ tool }, index, all) => all.findIndex((other) => other.tool === tool) === index)
				.map(({ tool, summarize }) => ({ tool, topics: summarize().topics }));
			const items = pickQuests(candidates, today);
			if (items.length) storedQuests.current = { day: today, items };
		});
	},
	/** Marks the quests that were fulfilled just now, and returns them. */
	check(
		tool: ToolSlug,
		topicOf: (kind: string, difficulty: Difficulty) => Topic | undefined
	): Quest[] {
		const today = currentDay();
		const fulfilled = this.on(today).filter((quest) => {
			const topic =
				quest.tool === tool && !quest.done ? topicOf(quest.kind, quest.difficulty) : undefined;
			return topic && isFulfilled(quest.type, topic, today);
		});
		if (fulfilled.length)
			storedQuests.current = {
				day: today,
				items: storedQuests.current.items.map((quest) =>
					fulfilled.includes(quest) ? { ...quest, done: true } : quest
				)
			};
		return fulfilled;
	}
};

/** Only loaded on tool pages, after the tool itself. */
let summaries = $state.raw<CourseSummaries[]>();

export const daily = {
	async load() {
		summaries ??= await Promise.all(courses.map(loadCourseSummaries));
		const today = currentDay();
		quests.ensure(todaysCourses(summaries, today).shown, today);
	},
	/** Undefined until everything is loaded, and without a bookmarked course. */
	goal(today: number): number | undefined {
		const { shown } = todaysCourses(summaries ?? [], today);
		return shown.length ? dailyGoal(shown, today) : undefined;
	}
};

export interface Achievement {
	type: 'mastered' | 'solid' | 'quest' | 'streak' | 'goal';
	title: string;
	description?: string;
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

/** Call this after an exercise was recorded. Returns what it achieved, the best first. */
export function finishExercise(
	tool: ToolSlug,
	/** Display name of the topic. */
	topic: string,
	tier: { before: Tier; after: Tier },
	topicOf: (kind: string, difficulty: Difficulty) => Topic | undefined
): Achievement[] {
	const achievements: Achievement[] = [];
	const today = currentDay();
	const { after } = tier;
	if (
		tiers.indexOf(after) < tiers.indexOf(tier.before) &&
		(after === 'mastered' || after === 'solid')
	)
		achievements.push({
			type: after,
			title: `${topic} is ${after}`,
			description: tierCount(tool, after)
		});

	const count = habit.record();
	const { learningDay, streak, goalReached } = habit.on(today);
	const goal = daily.goal(today);
	if (goal !== undefined && count >= goal && !goalReached) {
		habit.finishGoal();
		achievements.push({
			type: 'goal',
			title: 'Daily goal reached',
			description: `${count} exercises today`
		});
	}
	if (learningDay && count === minimumGoal)
		achievements.push({
			type: 'streak',
			title: `${streak.current} learning ${streak.current === 1 ? 'day' : 'days'} in a row`,
			description:
				streak.current % daysPerFreeze === 0
					? 'You earned a freeze, which saves your streak on a missed day'
					: 'Your streak is safe for today'
		});

	const fulfilled = quests.check(tool, topicOf);
	const left = quests.on(today).filter(({ done }) => !done).length;
	for (const quest of fulfilled)
		achievements.push({
			type: 'quest',
			title: `Quest done: ${questTitles[quest.type]}`,
			description: left ? `${left} more today` : 'All quests of today are done'
		});
	return achievements;
}
