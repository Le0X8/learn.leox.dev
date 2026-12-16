import { Persisted } from './persisted.svelte';

const tracked = new Persisted<string[]>('time-tracking', (stored) =>
	Array.isArray(stored) ? stored.filter((slug) => typeof slug === 'string') : []
);

/** Per-tool choice, switched on the tool's page. Off by default. */
export const timeTracking = {
	isOn(tool: string): boolean {
		return tracked.current.includes(tool);
	},
	toggle(tool: string) {
		tracked.current = this.isOn(tool)
			? tracked.current.filter((other) => other !== tool)
			: [...tracked.current, tool];
	}
};
