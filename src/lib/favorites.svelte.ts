import { courses, type Course } from './catalog';
import { Persisted } from './persisted.svelte';

const slugs = new Persisted<string[]>('favorite-courses', (stored) =>
	Array.isArray(stored) ? stored.filter((slug) => typeof slug === 'string') : []
);

export const favorites = {
	/** Bookmarked courses in the order they were bookmarked. */
	get courses(): Course[] {
		return slugs.current.flatMap((slug) => courses.find((course) => course.slug === slug) ?? []);
	},
	has(slug: string): boolean {
		return slugs.current.includes(slug);
	},
	toggle(slug: string) {
		slugs.current = this.has(slug)
			? slugs.current.filter((other) => other !== slug)
			: [...slugs.current, slug];
	}
};
