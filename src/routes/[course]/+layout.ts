import { error } from '@sveltejs/kit';
import { findCourse } from '#lib/catalog/index.js';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = ({ params }) => {
	const course = findCourse(params.course);
	if (!course) error(404, `There is no course called "${params.course}".`);
	return { course };
};
