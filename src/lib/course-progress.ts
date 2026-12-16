import { courseTools, loadSummarize, type Course, type ToolSlug } from './catalog';
import type { AreaState } from './pacing';
import {
	sumCounts,
	sumDays,
	type Counts,
	type Days,
	type PracticeSummary,
	type WeakArea
} from './practice';

/** How far the user is with all tools of a course. */
export interface CourseProgress {
	/** Exercise types, counted per difficulty. Solid ones are mastered; weak ones are in progress. */
	areas: { solid: number; inProgress: number; weak: number; total: number };
	/** Share of mastered areas, 0 to 100. */
	mastered: number;
	counts: Counts;
	states: AreaState[];
	days: Days;
	/** Tools with areas that aren't mastered, those with the most failing areas first. */
	open: { tool: ToolSlug; weakAreas: WeakArea[]; solid: number; total: number }[];
}

export interface CourseSummaries {
	course: Course;
	tools: { tool: ToolSlug; summarize: () => PracticeSummary }[];
}

export async function loadCourseSummaries(course: Course): Promise<CourseSummaries> {
	const loaded = await Promise.all(
		courseTools(course).map(async (tool) => ({ tool, summarize: await loadSummarize(tool) }))
	);
	return {
		course,
		tools: loaded.flatMap(({ tool, summarize }) => (summarize ? [{ tool, summarize }] : []))
	};
}

export function courseProgress({ tools }: Pick<CourseSummaries, 'tools'>): CourseProgress {
	const summaries = tools.map(({ tool, summarize }) => ({ tool, ...summarize() }));
	const open = summaries
		.map(({ tool, weakAreas, areas }) => ({ tool, weakAreas, ...areas }))
		// Stable, so tools without failing areas stay in the order of the course.
		.sort((a, b) => b.weakAreas.length - a.weakAreas.length);
	const sum = (value: (tool: (typeof open)[number]) => number) =>
		open.reduce((total, tool) => total + value(tool), 0);
	const solid = sum((tool) => tool.solid);
	const total = sum((tool) => tool.total);
	return {
		areas: {
			solid,
			inProgress: sum(({ inProgress }) => inProgress),
			weak: sum(({ weakAreas }) => weakAreas.length),
			total
		},
		// Rounded down: 100% has to mean that nothing is left.
		mastered: total ? Math.floor((solid / total) * 100) : 0,
		counts: sumCounts(summaries.map(({ counts }) => counts)),
		states: summaries.flatMap(({ states }) => states),
		days: sumDays(summaries.map(({ days }) => days)),
		open: open.filter((tool) => tool.solid < tool.total)
	};
}

/** The course with the largest share of failing areas, or else the one that is mastered the least. */
export function mostStruggling<T extends { progress: CourseProgress }>(
	courses: readonly T[]
): T | undefined {
	const weakShare = ({ progress: { areas } }: T) => (areas.total ? areas.weak / areas.total : 0);
	return courses
		.filter(({ progress }) => progress.areas.total)
		.toSorted(
			(a, b) => weakShare(b) - weakShare(a) || a.progress.mastered - b.progress.mastered
		)[0];
}
