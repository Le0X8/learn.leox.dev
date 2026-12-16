const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const units = [
	['year', 365 * 24 * 60],
	['month', 30 * 24 * 60],
	['week', 7 * 24 * 60],
	['day', 24 * 60],
	['hour', 60],
	['minute', 1]
] as const;

/** "just now", "5 minutes ago", "yesterday", ... */
export function timeAgo(at: number, now = Date.now()): string {
	const minutes = (now - at) / 60_000;
	const unit = units.find(([, length]) => minutes >= length);
	return unit ? format.format(-Math.floor(minutes / unit[1]), unit[0]) : 'just now';
}
