import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup } from './backup';

function fakeStorage(entries: Record<string, string> = {}): Storage {
	const map = new Map(Object.entries(entries));
	return {
		get length() {
			return map.size;
		},
		key: (index) => [...map.keys()][index] ?? null,
		getItem: (key) => map.get(key) ?? null,
		setItem: (key, value) => void map.set(key, value),
		removeItem: (key) => void map.delete(key),
		clear: () => map.clear()
	};
}

describe('backup', () => {
	it('round-trips this site’s data and leaves other keys alone', () => {
		const source = fakeStorage({
			'zzl:favorite-courses': '["rvs"]',
			'zzl:broken': '{',
			unrelated: '"secret"'
		});
		const backup = parseBackup(JSON.stringify(createBackup(source)))!;
		expect(backup.data).toEqual({ 'favorite-courses': ['rvs'] });

		const target = fakeStorage({ 'zzl:favorite-courses': '[]', 'zzl:other': '1' });
		restoreBackup(backup, target);
		expect(target.getItem('zzl:favorite-courses')).toBe('["rvs"]');
		expect(target.getItem('zzl:other')).toBe('1');
	});

	it.each([
		'',
		'null',
		'[]',
		'{"data":{}}',
		'{"app":"zufaulzumlernen","version":1,"exportedAt":"x","data":{}}',
		'{"app":"zufaulzumlernen","version":1,"exportedAt":"2026-01-01","data":[]}'
	])('rejects %s', (text) => {
		expect(parseBackup(text)).toBeNull();
	});
});
