/** Checks that every exercise tool has to pass. One spec file per course, so that they run in parallel. */
import { describe, expect, it } from 'vitest';
import { tools } from '#lib/catalog/index.js';
import { check, fieldsOf, levels, targetTime, type TrainerDefinition } from './exercise';
import { samples } from './testing';

export function checkDefinitions(definitions: readonly TrainerDefinition[]) {
	describe.each(definitions)('$slug', (definition) => {
		const kinds = Object.keys(definition.kinds);

		it('is registered under its slug', () => {
			expect(Object.keys(tools)).toContain(definition.slug);
		});

		it('allows more time on higher difficulties', () => {
			for (const kind of kinds) {
				const [easy, medium, hard] = levels.map((difficulty) =>
					targetTime(definition, { kind, difficulty })
				);
				expect(easy).toBeLessThan(medium);
				expect(medium).toBeLessThan(hard);
			}
		});

		describe.each(kinds)('%s', (kind) => {
			it.each(levels)('%s: answers are accepted and the text is complete', (difficulty) => {
				for (const exercise of samples(definition, kind, difficulty)) {
					const fields = fieldsOf(exercise);
					expect(fields.length).toBeGreaterThan(0);
					expect(new Set(fields.map((field) => field.id)).size).toBe(fields.length);
					for (const field of fields) {
						expect(check(field, field.answer).status).toBe('correct');
						const options = field.format.options ?? [];
						expect(new Set(options).size).toBe(options.length);
					}
					// Both are used as keys when rendering.
					for (const list of [exercise.explanation, exercise.given ?? []])
						expect(new Set(list).size).toBe(list.length);
					expect(JSON.stringify(exercise)).not.toMatch(/NaN|undefined|null|Infinity/);
				}
			});
		});
	});

	it('asks multiple choice questions in every quiz topic, on every difficulty', () => {
		const missing = definitions.flatMap(({ slug, generators }) =>
			Object.entries(generators).flatMap(([kind, generator]) =>
				levels
					.filter((difficulty) => {
						const count = generator.questions?.[difficulty] ?? 0;
						const controls = Array.from(
							{ length: count },
							(_, index) => fieldsOf(generator(Math.random, difficulty, index))[0].format.control
						);
						return count > 0 && !controls.includes('multiple');
					})
					.map((difficulty) => `${slug} ${kind} ${difficulty}`)
			)
		);
		expect(missing).toEqual([]);
	});
}
