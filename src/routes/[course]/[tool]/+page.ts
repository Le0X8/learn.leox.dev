import { error } from '@sveltejs/kit';
import { courses, courseTools, findLinkedTool } from '#lib/catalog/index.js';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	courses.flatMap((course) => courseTools(course).map((tool) => ({ course: course.slug, tool })));

export const load: PageLoad = async ({ params, parent }) => {
	const { course } = await parent();
	const tool = findLinkedTool(course, params.tool);
	if (!tool) error(404, `${course.short} has no tool called "${params.tool}".`);
	return { slug: params.tool, title: tool.title, component: (await tool.load()).default };
};
