import { courseTools, loadSummarize, type Course, type ToolSlug } from './catalog';
import { type Remaining, type Tier } from './mastery';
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
	/** Topics by tier. */
	tiers: Record<Tier, number>;
	total: number;
	/** Topics with many recent mistakes. */
	weak: number;
	/** Share of mastered topics, 0 to 100. */
	mastered: number;
	counts: Counts;
	remaining: Remaining[];
	days: Days;
	/** Tools with topics that aren't mastered, those with the most failing areas first. */
	open: { tool: ToolSlug; weakAreas: WeakArea[]; left: number }[];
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
	const sum = (tier: Tier) => summaries.reduce((total, { tiers }) => total + tiers[tier], 0);
	const tiers = {
		mastered: sum('mastered'),
		solid: sum('solid'),
		progress: sum('progress'),
		new: sum('new')
	};
	const total = tiers.mastered + tiers.solid + tiers.progress + tiers.new;
	return {
		tiers,
		total,
		weak: summaries.reduce((total, { weakAreas }) => total + weakAreas.length, 0),
		// Rounded down: 100% has to mean that nothing is left.
		mastered: total ? Math.floor((tiers.mastered / total) * 100) : 0,
		counts: sumCounts(summaries.map(({ counts }) => counts)),
		remaining: summaries.flatMap(({ remaining }) => remaining),
		days: sumDays(summaries.map(({ days }) => days)),
		open: summaries
			.map(({ tool, weakAreas, tiers }) => ({
				tool,
				weakAreas,
				left: tiers.solid + tiers.progress + tiers.new
			}))
			.filter(({ left }) => left > 0)
			// Stable, so tools without failing topics stay in the order of the course.
			.sort((a, b) => b.weakAreas.length - a.weakAreas.length)
	};
}

/** The course with the largest share of failing areas, or else the one that is mastered the least. */
export function mostStruggling<T extends { progress: CourseProgress }>(
	courses: readonly T[]
): T | undefined {
	const weakShare = ({ progress: { weak, total } }: T) => (total ? weak / total : 0);
	return courses
		.filter(({ progress }) => progress.total)
		.toSorted(
			(a, b) => weakShare(b) - weakShare(a) || a.progress.mastered - b.progress.mastered
		)[0];
}
