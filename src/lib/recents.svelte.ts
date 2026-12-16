import {
	courses,
	coursesLinking,
	findLinkedTool,
	tools,
	type Course,
	type ToolSlug
} from './catalog';
import { Persisted } from './persisted.svelte';

export interface Visit {
	tool: ToolSlug;
	/** The course directory the tool was opened from. */
	course: Course;
	/** Timestamp in milliseconds. */
	at: number;
}

const storedLimit = 12;

interface StoredVisit {
	tool: string;
	course: string;
	at: number;
}

function isStoredVisit(value: unknown): value is StoredVisit {
	const visit = value as Partial<StoredVisit> | null;
	return (
		typeof visit?.tool === 'string' && typeof visit.course === 'string' && Number.isFinite(visit.at)
	);
}

const visits = new Persisted<StoredVisit[]>('recent-tools', (stored) =>
	Array.isArray(stored) ? stored.filter(isStoredVisit) : []
);

/** Most recently used tools first, each listed once. Skips tools that no longer exist. */
export function recentTools(): Visit[] {
	return visits.current.flatMap(({ tool, course: slug, at }) => {
		if (!Object.hasOwn(tools, tool)) return [];
		const toolSlug = tool as ToolSlug;
		// Fall back to another course if the tool was unlinked from this one.
		const course =
			courses.find((course) => course.slug === slug && findLinkedTool(course, tool)) ??
			coursesLinking(toolSlug)[0];
		return [{ tool: toolSlug, course, at }];
	});
}

/** Call this when an exercise is finished: merely opening a tool doesn't count as using it. */
export function recordVisit(tool: string, course: string) {
	const others = visits.current.filter((visit) => visit.tool !== tool);
	visits.current = [{ tool, course, at: Date.now() }, ...others].slice(0, storedLimit);
}
