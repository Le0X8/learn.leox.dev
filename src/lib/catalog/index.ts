import { courses, type Course } from './courses';
import type { PracticeSummary } from '../practice';
import { tools, type Tool, type ToolProps, type ToolSlug } from './tools';

export { courses, tools };
export type { Course, Tool, ToolProps, ToolSlug };
export type { ToolGroup } from './courses';

export function findCourse(slug: string): Course | undefined {
	return courses.find((course) => course.slug === slug);
}

export function courseTools(course: Course): ToolSlug[] {
	return course.groups.flatMap((group) => group.tools);
}

/** Resolves a tool through a course directory; undefined if the course doesn't link to it. */
export function findLinkedTool(course: Course, slug: string): Tool | undefined {
	const linked = courseTools(course).find((tool) => tool === slug);
	return linked && tools[linked];
}

export function coursesLinking(tool: ToolSlug): Course[] {
	return courses.filter((course) => courseTools(course).includes(tool));
}

/** Gives access to a tool's metrics without loading the tool; undefined if it doesn't keep scores. */
export async function loadSummarize(slug: ToolSlug): Promise<(() => PracticeSummary) | undefined> {
	const tool: Tool = tools[slug];
	return (await tool.loadProgress?.())?.summarize;
}
