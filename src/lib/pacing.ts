import { addReview, type Counts, type Review, totalAttempts } from './practice';

/** What is left to do for one area. */
export interface AreaState {
	/** Correct attempts until it is solid again; 0 if it is. */
	missing: number;
	/** Missing if it was never tried. */
	review?: Review;
}

export interface Pace {
	/** Areas to master per learning day. */
	topics: number;
	/** Exercises per learning day if all answers are correct, including repetitions. */
	exercises: number;
}

/** Repetitions until `goal` if each one happens on the last day before the area fades. */
function repetitions(review: Review, goal: number): number {
	let count = 0;
	for (let { day, interval } = review; day + interval < goal; count++)
		({ day, interval } = addReview({ day, interval }, true, day + interval));
	return count;
}

/**
 * How much to do on each learning day, so that every area is solid on the day `goal`. Assumes that
 * new areas are spread evenly over the learning days; those mastered early have to be repeated.
 */
export function suggestPace(
	areas: readonly AreaState[],
	learningDays: readonly number[],
	goal: number,
	/** Attempts that were already made today, if it is a learning day. Keeps the goal of the day stable. */
	today: Counts
): Pace | undefined {
	if (!learningDays.length) return undefined;
	const open = areas.filter(({ missing }) => missing > 0);
	const perDay = (count: number) => Math.ceil(count / learningDays.length);

	let exercises = totalAttempts(today);
	for (const { missing, review } of areas)
		if (!missing && review) exercises += repetitions(review, goal);
	for (const [index, { missing, review }] of open.entries()) {
		const day = learningDays[Math.floor((index * learningDays.length) / open.length)];
		exercises += missing + repetitions(addReview(review, true, day), goal);
	}
	return { topics: perDay(open.length), exercises: perDay(exercises) };
}
