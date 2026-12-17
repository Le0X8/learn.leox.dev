import { courses } from '#lib/catalog/index.js';
import { loadCourseSummaries } from '#lib/course-progress.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => ({
	summaries: await Promise.all(courses.map(loadCourseSummaries))
});
