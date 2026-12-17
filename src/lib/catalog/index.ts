import { courses, type Course } from './courses';
import type { PracticeSummary } from '../practice';
import type { Component } from 'svelte';
import { tools, type AnyTrainer, type Tool, type ToolProps, type ToolSlug } from './tools';

export { courses, tools };
export type { Course, Tool, ToolProps, ToolSlug };
export type { ToolGroup } from './courses';

export function findCourse(slug: string): Course | undefined {
	return courses.find((course) => course.slug === slug);
}

/** What the grade depends on. */
export const examName = (course: Course | undefined) =>
	course?.presentation ? 'presentation' : 'exam';

export const capitalizedExam = (slug: string) =>
	examName(findCourse(slug)) === 'presentation' ? 'Presentation' : 'Exam';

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

export type ToolComponents = Partial<Record<ToolSlug, Component<ToolProps>>>;

/** Loads several tools at once, so that nothing has to load between their questions. */
export async function loadComponents(slugs: readonly ToolSlug[]): Promise<ToolComponents> {
	const loaded = await Promise.all(
		[...new Set(slugs)].map(async (slug) => [slug, (await tools[slug].load()).default] as const)
	);
	return Object.fromEntries(loaded);
}

/** Gives access to a tool's metrics without loading the tool; undefined if it doesn't keep scores. */
export async function loadSummarize(slug: ToolSlug): Promise<(() => PracticeSummary) | undefined> {
	const tool: Tool = tools[slug];
	return (await tool.loadProgress?.())?.summarize;
}

export async function loadTrainer(slug: ToolSlug): Promise<AnyTrainer | undefined> {
	const tool: Tool = tools[slug];
	return (await tool.loadProgress?.())?.trainer;
}
