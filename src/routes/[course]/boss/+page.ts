import { courses } from '#lib/catalog/index.js';
import { loadCourseSummaries } from '#lib/course-progress.js';
import type { EntryGenerator, PageLoad } from './$types';

/** Most links only appear once the saved data is loaded and can't be crawled, so list all pages. */
export const entries: EntryGenerator = () => courses.map(({ slug }) => ({ course: slug }));

export const load: PageLoad = async ({ parent }) => loadCourseSummaries((await parent()).course);
