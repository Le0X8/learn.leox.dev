import type { Remaining } from './mastery';
import { addReview, type Counts, type Review, totalAttempts } from './practice';

export interface Pace {
	/** Topics to practice per learning day. Each one comes up on several days until it is mastered. */
	topics: number;
	/** Exercises per learning day if all answers are correct, including repetitions. */
	exercises: number;
	/** False if there aren't enough days left to master everything. */
	reachable: boolean;
}

/** Repetitions until `goal` if each one happens on the last day before the topic fades. */
function repetitions(review: Review, goal: number): number {
	let count = 0;
	for (let { day, interval } = review; day + interval < goal; count++)
		({ day, interval } = addReview({ day, interval }, true, day + interval));
	return count;
}

/**
 * How much to do on each learning day, so that every topic is mastered on the day `goal`. Assumes
 * that new topics are spread evenly over the learning days; those mastered early have to be repeated.
 */
export function suggestPace(
	topics: readonly Omit<Remaining, 'forSolid'>[],
	learningDays: readonly number[],
	goal: number,
	/** Attempts that were already made today, if it is a learning day. Keeps the goal of the day stable. */
	today: Counts
): Pace | undefined {
	const count = learningDays.length;
	if (!count) return undefined;
	const open = topics.filter(({ days }) => days > 0);

	let exercises = totalAttempts(today);
	let sessions = 0;
	for (const { days, review } of topics)
		if (!days && review) exercises += repetitions(review, goal);
	for (const [index, { answers, days, review }] of open.entries()) {
		const start = Math.floor((index * count) / open.length);
		const mastered = learningDays[Math.min(count - 1, start + days - 1)];
		exercises += answers + repetitions(addReview(review, true, mastered), goal);
		sessions += days;
	}
	return {
		topics: Math.min(open.length, Math.ceil(sessions / count)),
		exercises: Math.ceil(exercises / count),
		reachable: open.every(({ days }) => days <= count)
	};
}
