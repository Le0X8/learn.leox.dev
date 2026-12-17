import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, replaceMemory, restoreBackup } from './backup';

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

	it('replaces everything of this site, but not what is private', () => {
		const target = fakeStorage({
			'zzl:favorite-courses': '[]',
			'zzl:other': '1',
			'zzl-private:credentials': '"secret"'
		});
		const backup = createBackup(fakeStorage({ 'zzl:favorite-courses': '["rvs"]' }));
		replaceMemory(backup, target);
		expect(target.getItem('zzl:favorite-courses')).toBe('["rvs"]');
		expect(target.getItem('zzl:other')).toBeNull();
		expect(target.getItem('zzl-private:credentials')).toBe('"secret"');
		expect(JSON.stringify(createBackup(target))).not.toContain('secret');
	});

	it('changes nothing if the storage is full', () => {
		const target = fakeStorage({ 'zzl:a': '1', 'zzl:b': '2' });
		const setItem = target.setItem.bind(target);
		target.setItem = (key, value) => {
			if (value.length > 5) throw new Error('full');
			setItem(key, value);
		};
		const backup = { ...createBackup(target), data: { a: 5, c: 1, d: 'too long' } };
		expect(() => replaceMemory(backup, target)).toThrow('full');
		expect(createBackup(target).data).toEqual({ a: 1, b: 2 });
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
