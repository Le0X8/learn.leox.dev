/**
 * Tiers of a topic (one exercise kind on one difficulty). Pure functions; `TrainerState` saves the data.
 *
 * - In progress: tried.
 * - Solid: every question was answered correctly 3 times, and few of the recent answers were wrong.
 * - Mastered: also, the whole set was completed without a mistake on 3 different days.
 *
 * A mistake makes a mastered topic solid, several ones put it back in progress. Without practice, a topic
 * loses one tier after another. All-time scores are kept elsewhere and never change because of that.
 */
import {
	addAttempt,
	addReview,
	failureRate,
	forgottenAfter,
	type Recent,
	type Review
} from './practice';

/** Best first, which is also the display order. */
export const tiers = ['mastered', 'solid', 'progress', 'new'] as const;
export type Tier = (typeof tiers)[number];

/** What a topic consists of. */
export interface QuestionSet {
	/** Different questions. Exercises with random values count as one. */
	questions: number;
	/** Answers it takes to complete the set. */
	size: number;
}

/** For exercises with random values, where there is no list of questions to complete. */
export const randomSet: QuestionSet = { questions: 1, size: 3 };

export interface Topic {
	/** Recent first attempts. */
	recent: Recent;
	/** Correct answers by question, up to `roundsForSolid`. */
	correct: readonly number[];
	/** The set that is being completed. Starts over with every mistake and every day. */
	run: { day: number; questions: readonly number[] };
	/** Days on which the set was completed without a mistake, up to `daysForMastery`. */
	flawlessDays: readonly number[];
	/** Missing if it was never tried. */
	review?: Review;
}

export const roundsForSolid = 3;
export const daysForMastery = 3;

/** Highest share of recent mistakes that a solid topic may have: 2 of 8. */
const toleratedFailures = 0.25;

export const newTopic: Topic = {
	recent: [],
	correct: [],
	run: { day: 0, questions: [] },
	flawlessDays: []
};

export const isWeak = ({ recent }: Pick<Topic, 'recent'>) =>
	failureRate(recent) > toleratedFailures;

const questionsOf = (set: QuestionSet) =>
	Array.from({ length: set.questions }, (_, index) => index);

/** Correct answers that count towards solid. */
export const roundsDone = (topic: Topic, set: QuestionSet) =>
	questionsOf(set).reduce(
		(sum, question) => sum + Math.min(roundsForSolid, topic.correct[question] ?? 0),
		0
	);

export function tierOf(topic: Topic, set: QuestionSet): Tier {
	if (!topic.recent.length) return 'new';
	if (isWeak(topic) || roundsDone(topic, set) < roundsForSolid * set.questions) return 'progress';
	return topic.flawlessDays.length >= daysForMastery ? 'mastered' : 'solid';
}

/**
 * The topic as it is known today. It drops a tier when its review is overdue, and another one every
 * four weeks after that. One more round (or flawless set) brings the lost tier back.
 */
export function fade(topic: Topic, set: QuestionSet, today: number): Topic {
	const { review } = topic;
	if (!review) return topic;
	let faded = topic;
	const first = tierOf(topic, set) === 'progress' ? forgottenAfter : review.interval;
	for (let end = review.day + first; today > end; end += forgottenAfter) {
		const tier = tierOf(faded, set);
		if (tier === 'mastered')
			faded = { ...faded, flawlessDays: faded.flawlessDays.slice(0, daysForMastery - 1) };
		else if (tier === 'solid')
			faded = {
				...faded,
				correct: faded.correct.map((count) => Math.min(count, roundsForSolid - 1)),
				flawlessDays: []
			};
		else return newTopic;
	}
	return faded;
}

/** The last day before `fade` takes away a tier; undefined if there is nothing left to lose. */
export function lastDayOnTier(topic: Topic, set: QuestionSet, today: number): number | undefined {
	const tier = tierOf(fade(topic, set, today), set);
	if (tier === 'new' || !topic.review) return undefined;
	let day = topic.review.day;
	day += tierOf(topic, set) === 'progress' ? forgottenAfter : topic.review.interval;
	while (day < today) day += forgottenAfter;
	return day;
}

/** The set of today, as far as it was completed without a mistake. */
export const runToday = ({ run }: Topic, today: number) => (run.day === today ? run.questions : []);

/** Records a first attempt. `topic` has to be faded already. */
export function answer(
	topic: Topic,
	set: QuestionSet,
	question: number,
	correct: boolean,
	today: number
): Topic {
	const next = {
		...topic,
		recent: addAttempt(topic.recent, correct),
		review: addReview(topic.review, correct, today)
	};
	if (!correct)
		return {
			...next,
			run: { day: today, questions: [] },
			flawlessDays: isWeak(next) ? [] : topic.flawlessDays.slice(0, daysForMastery - 1)
		};

	const done = runToday(topic, today);
	// Random exercises have no identity, so each one counts as another question of the set.
	const id = set.questions === 1 ? done.length : question;
	const questions = done.includes(id) || done.length >= set.size ? done : [...done, id];
	const flawless = questions.length >= set.size && !topic.flawlessDays.includes(today);
	return {
		...next,
		correct: questionsOf(set).map((index) =>
			Math.min(roundsForSolid, (topic.correct[index] ?? 0) + (index === question ? 1 : 0))
		),
		run: { day: today, questions },
		flawlessDays: flawless
			? [...topic.flawlessDays, today].slice(-daysForMastery)
			: topic.flawlessDays
	};
}

/** The question that helps the most: first those missing in today's set, then the least practiced. */
export function chooseQuestion(
	topic: Topic,
	set: QuestionSet,
	today: number,
	/** Not asked twice in a row. */
	last?: number,
	rng: () => number = Math.random
): number {
	const run = runToday(topic, today);
	const priority = (question: number) =>
		(run.includes(question) ? roundsForSolid + 1 : 0) + (topic.correct[question] ?? 0);
	const options = questionsOf(set).filter((question) => set.questions === 1 || question !== last);
	const best = Math.min(...options.map(priority));
	const candidates = options.filter((question) => priority(question) === best);
	return candidates[Math.floor(rng() * candidates.length)];
}

/** Relative chance of being asked. */
export function weight(topic: Topic, set: QuestionSet, today: number): number {
	if (isWeak(topic)) return 2 + 6 * failureRate(topic.recent);
	const tier = tierOf(topic, set);
	if (tier === 'mastered') return 1;
	// More sets on the same day don't help a solid topic.
	if (tier === 'solid') return topic.flawlessDays.includes(today) ? 1 : 2;
	return 3;
}

/** Correct answers in a row until the topic isn't weak anymore. */
export function recoveryAnswers({ recent }: Pick<Topic, 'recent'>): number {
	let count = 0;
	for (let next = recent; isWeak({ recent: next }); count++) next = addAttempt(next, true);
	return count;
}

/** What is left until the topic is mastered, if all answers are correct. */
export interface Remaining {
	answers: number;
	/** Days with a flawless set. */
	days: number;
	review?: Review;
	/** Answers until it is only solid, which may happen on a single day. */
	forSolid: number;
}

/** The same, if every topic only has to be solid. */
export const untilSolid = (topics: readonly Remaining[]): Remaining[] =>
	topics.map((topic) => ({
		...topic,
		answers: topic.forSolid,
		days: topic.forSolid ? 1 : 0
	}));

export function remaining(topic: Topic, set: QuestionSet, today: number): Remaining {
	const { review } = topic;
	if (tierOf(topic, set) === 'mastered') return { answers: 0, days: 0, review, forSolid: 0 };
	const days = daysForMastery - topic.flawlessDays.length;
	const run = topic.flawlessDays.includes(today) ? 0 : runToday(topic, today).length;
	const rounds = roundsForSolid * set.questions - roundsDone(topic, set);
	const forSolid = Math.max(rounds, recoveryAnswers(topic));
	return { answers: Math.max(days * set.size - run, forSolid), days, review, forSolid };
}

/** Tolerates invalid data. Older versions only stored the recent attempts, not which question they were for. */
export function parseTopic(
	stored: unknown,
	set: QuestionSet,
	recent: Recent,
	review: Review | undefined
): Topic {
	if (!recent.length) return newTopic;
	const { correct, run, flawlessDays } = (stored ?? {}) as Partial<Record<string, unknown>>;
	const { day, questions } = (run ?? {}) as Partial<Record<string, unknown>>;
	const numbers = (value: unknown) =>
		Array.isArray(value)
			? value.filter((entry): entry is number => Number.isSafeInteger(entry) && entry >= 0)
			: [];
	const successes = recent.filter(Boolean).length;
	return {
		recent,
		review,
		correct: Array.isArray(correct)
			? numbers(correct)
			: questionsOf(set).map((index) => Math.ceil(Math.max(0, successes - index) / set.questions)),
		run: { day: numbers([day])[0] ?? 0, questions: [...new Set(numbers(questions))] },
		flawlessDays: [...new Set(numbers(flawlessDays))].slice(-daysForMastery)
	};
}
