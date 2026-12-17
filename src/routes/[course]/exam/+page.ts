import { error } from '@sveltejs/kit';
import { courses } from '#lib/catalog/index.js';
import { loadCourseSummaries } from '#lib/course-progress.js';
import type { EntryGenerator, PageLoad } from './$types';

/** Most links only appear once the saved data is loaded and can't be crawled, so list all pages. */
export const entries: EntryGenerator = () =>
	courses.filter(({ presentation }) => !presentation).map(({ slug }) => ({ course: slug }));

export const load: PageLoad = async ({ parent }) => {
	const { course } = await parent();
	if (course.presentation) error(404, 'There is no written exam in this course');
	return loadCourseSummaries(course);
};
