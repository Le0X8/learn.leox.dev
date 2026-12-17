import type { CourseSummaries } from './course-progress';
import { favorites } from './favorites.svelte';
import { addMistake, parseMistakes, passReview, type Mistake } from './mistakes';
import { Persisted } from './persisted.svelte';
import { currentDay } from './planner';

interface Stored {
	list: Mistake[];
	/** Questions that were right in all reviews. */
	learned: number;
}

const stored = new Persisted<Stored>('mistakes', (value) => {
	const { list, learned } = (value ?? {}) as Partial<Record<keyof Stored, unknown>>;
	return {
		list: parseMistakes(list),
		learned: Number.isSafeInteger(learned) ? (learned as number) : 0
	};
});

/** Those of bookmarked courses, as far as their topics still exist. */
export function reviewable(summaries: readonly CourseSummaries[]): Mistake[] {
	const topics = summaries
		.filter(({ course }) => favorites.has(course.slug))
		.flatMap(({ tools }) =>
			tools.flatMap(({ tool, summarize }) =>
				summarize().topics.map(({ kind }) => `${tool} ${kind}`)
			)
		);
	return mistakes.all.filter(({ tool, kind }) => topics.includes(`${tool} ${kind}`));
}

export const mistakes = {
	get all(): readonly Mistake[] {
		return stored.current.list;
	},
	get learned(): number {
		return stored.current.learned;
	},
	add(mistake: Omit<Mistake, 'step' | 'due'>) {
		stored.current = {
			...stored.current,
			list: addMistake(this.all, mistake, currentDay())
		};
	},
	/** The question was right in a review. */
	pass(mistake: Mistake) {
		const list = passReview(this.all, mistake, currentDay());
		const learned = this.learned + (this.all.length - list.length);
		stored.current = { list, learned };
	}
};
