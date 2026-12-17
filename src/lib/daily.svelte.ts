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
	unlockedBetween,
	type Medal
} from './achievements';
import { achievements } from './achievements.svelte';
import { courses, tools, type ToolSlug } from './catalog';
import {
	courseProgress,
	loadCourseSummaries,
	mostStruggling,
	type CourseProgress,
	type CourseSummaries
} from './course-progress';
import { favorites } from './favorites.svelte';
import { daysPerFreeze, goalFor } from './habit';
import { habit } from './habit.svelte';
import { isWeak, tiers, type Tier } from './mastery';
import { suggestPace } from './pacing';
import { Persisted } from './persisted.svelte';
import { currentDay, currentHour, parseDay, planDays } from './planner';
import { lastDays, noAttempts } from './practice';
import {
	advanceQuest,
	pickQuests,
	questTypes,
	rescueDays,
	type ExerciseEvent,
	type Quest,
	type QuestType
} from './quests';
import { schedule } from './schedule.svelte';
import { timeTracking } from './time-tracking.svelte';
import { levels } from './trainer/exercise';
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

const isTool = (value: unknown): value is ToolSlug =>
	typeof value === 'string' && Object.hasOwn(tools, value);

/** Undefined for anything that isn't a quest, also of older versions. They only last a day anyway. */
function parseQuest(value: unknown): Quest | undefined {
	const { type, tool, topic, count, tools, done } = (value ?? {}) as Partial<
		Record<keyof Quest, unknown>
	>;
	if (typeof type !== 'string' || !Object.hasOwn(questTypes, type)) return undefined;
	const quest: Quest = {
		type: type as QuestType,
		count: Number.isSafeInteger(count) ? (count as number) : 0,
		done: done === true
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
	return {
		...quest,
		tools: Array.isArray(tools) ? tools.filter((tool) => typeof tool === 'string') : []
	};
}

const storedQuests = new Persisted<{ day: number; items: Quest[] }>('quests', (value) => {
	const { day, items } = (value ?? {}) as { day?: unknown; items?: unknown };
	return {
		day: Number.isSafeInteger(day) ? (day as number) : 0,
		items: Array.isArray(items) ? items.flatMap((item) => parseQuest(item) ?? []) : []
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
				.map(({ tool, summarize }) => {
					const { topics, days } = summarize();
					const lastUsed = parseDay(Object.keys(days).at(-1) ?? '');
					return { tool, topics, lastUsed, timed: timeTracking.isOn(tool) };
				});
			const previous = storedQuests.current.items.map(({ type }) => type);
			const items = pickQuests(candidates, today, previous);
			if (items.length) storedQuests.current = { day: today, items };
		});
	},
	/** Returns the quests that were finished by this exercise. */
	advance(event: ExerciseEvent): Quest[] {
		const today = currentDay();
		const before = this.on(today);
		const items = before.map((quest) => advanceQuest(quest, event, today));
		if (items.some((quest, index) => quest !== before[index]))
			storedQuests.current = { day: today, items };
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
	type: 'mastered' | 'solid' | 'quest' | 'streak' | 'goal' | 'achievement' | 'ring';
	title: string;
	description?: string;
	/** For the type `achievement`. Secret ones have no medal. */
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

/** Call this after an exercise was recorded. Returns what it achieved, the best first. */
export function finishExercise(
	exercise: Pick<ExerciseEvent, 'tool' | 'kind' | 'difficulty' | 'correct' | 'quick'>,
	/** Display name of the topic. */
	name: string,
	before: TopicState,
	after: TopicState
): Reward[] {
	const { tool, kind, difficulty } = exercise;
	const today = currentDay();
	const rewards: Reward[] = [];
	const { tier } = after;
	if (tiers.indexOf(tier) < tiers.indexOf(before.tier) && (tier === 'mastered' || tier === 'solid'))
		rewards.push({
			type: tier,
			title: `${name} is ${tier}`,
			description: tierCount(tool, tier)
		});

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

	const finished = quests.advance({ ...exercise, topic: after.topic, tier });
	const left = quests.on(today).filter(({ done }) => !done).length;
	for (const [index, quest] of finished.entries()) {
		const last = !left && index === finished.length - 1;
		const stars = questStars + (last ? allQuestsStars : 0);
		rewards.push({
			type: 'quest',
			title: `Quest done: ${questTypes[quest.type].title}`,
			description: `+${stars} ${stars === 1 ? 'star' : 'stars'}, ${last ? 'all quests of today are done' : `${left} more today`}`
		});
	}

	const starsBefore = achievements.stars;
	achievements.count({
		tool,
		topic: `${tool}:${kind}:${difficulty}`,
		correct: exercise.correct,
		quick: exercise.quick,
		day: today,
		hour: currentHour(),
		lastDay,
		flawless:
			after.topic.flawlessDays.includes(today) && !before.topic.flawlessDays.includes(today),
		fixed: isWeak(before.topic) && !isWeak(after.topic),
		rescued:
			exercise.correct &&
			before.lastDay !== undefined &&
			before.topic.review?.day !== today &&
			before.lastDay - today <= rescueDays,
		goal: reachedGoal,
		quests: finished.length,
		board: finished.length > 0 && !left
	});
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
	for (const id of unlockedBetween(starsBefore, achievements.stars))
		rewards.push({
			type: 'ring',
			title: `New ring style: ${ringStyles[id].name}`,
			description: 'Choose it on the achievements page'
		});
	return rewards;
}
