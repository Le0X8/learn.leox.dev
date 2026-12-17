import { Persisted } from './persisted.svelte';
import { isOverclocked, parseRuns, type RunResult, type RunType } from './runs';

/** All finished runs, oldest first. */
const stored = new Persisted<RunResult[]>('runs', parseRuns);

export const runs = {
	get all(): readonly RunResult[] {
		return stored.current;
	},
	/** Every type can be finished once a day. */
	result(day: number, type: RunType): RunResult | undefined {
		return stored.current.find((run) => run.day === day && run.type === type);
	},
	/** Quests earn double stars on this day. */
	overclocked(day: number): boolean {
		return stored.current.some((run) => run.day === day && isOverclocked(run));
	},
	add(result: RunResult) {
		stored.current = [...stored.current, result];
	}
};
