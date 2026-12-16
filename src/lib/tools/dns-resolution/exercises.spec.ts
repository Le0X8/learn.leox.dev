import { describe, expect, it } from 'vitest';
import { check, fieldsOf, generate } from '#lib/trainer/exercise.js';
import { dnsTrainer, resolutionPath } from './exercises';

describe('resolutionPath', () => {
	it('takes 8 messages with empty caches', () => {
		expect(resolutionPath('iterative', 'nothing').join(' ')).toBe(
			'client local root local tld local authoritative local client'
		);
		expect(resolutionPath('recursive', 'nothing').join(' ')).toBe(
			'client local root tld authoritative tld root local client'
		);
	});

	it('skips cached servers', () => {
		expect(resolutionPath('iterative', 'tld').join(' ')).toBe(
			'client local tld local authoritative local client'
		);
		expect(resolutionPath('recursive', 'tld').join(' ')).toBe(
			'client local tld authoritative tld local client'
		);
		for (const mode of ['iterative', 'recursive'] as const) {
			expect(resolutionPath(mode, 'authoritative').join(' ')).toBe(
				'client local authoritative local client'
			);
			expect(resolutionPath(mode, 'record').join(' ')).toBe('client local client');
		}
	});
});

it('says which arrow is wrong', () => {
	const [field] = fieldsOf(generate(dnsTrainer, 'recursive', 'easy', () => 0));
	const note = (path: string) => check(field, path);
	expect(note('')).toMatchObject({ status: 'malformed' });
	expect(note('local client')).toMatchObject({ note: 'Arrow 1 starts at the wrong host.' });
	expect(note('client local root local')).toMatchObject({
		note: 'Arrow 3 goes to the wrong host.'
	});
	expect(note('client local root')).toMatchObject({
		note: "Arrows 1 to 2 are right, but the resolution isn't finished."
	});
	expect(note(`${field.answer} local`)).toMatchObject({
		note: 'The first 8 arrows are right, but there are too many.'
	});
});
