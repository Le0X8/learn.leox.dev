import { expect, it } from 'vitest';
import { addMistake, dueOn, parseMistakes, passReview, type Mistake } from './mistakes';

const mistake = (changes: Partial<Mistake> = {}) => ({
	tool: 'http-quiz' as const,
	kind: 'versions',
	difficulty: 'easy' as const,
	seed: 1,
	name: 'Versions',
	question: 'Which one?',
	...changes
});

it('asks a question again after 1, 3 and 7 days, until it was always right', () => {
	let list = addMistake([], mistake(), 100);
	expect(dueOn(list, 100)).toEqual([]);
	for (const [today, next] of [
		[101, 104],
		[104, 111]
	]) {
		expect(dueOn(list, today)).toHaveLength(1);
		list = passReview(list, list[0], today);
		expect(list[0].due).toBe(next);
	}
	expect(passReview(list, list[0], 111)).toEqual([]);
});

it('starts over after another mistake', () => {
	const list = passReview(addMistake([], mistake(), 100), mistake(), 101);
	expect(addMistake(list, mistake(), 104)).toMatchObject([{ step: 0, due: 105 }]);
});

it('counts late reviews from the day they happen', () => {
	const list = addMistake([], mistake(), 100);
	expect(dueOn(list, 120)).toHaveLength(1);
	expect(passReview(list, list[0], 120)[0].due).toBe(123);
});

it('recognizes fixed questions by their position, whatever the order of their options', () => {
	const list = addMistake([], mistake({ questionIndex: 4 }), 100);
	expect(addMistake(list, mistake({ questionIndex: 4, seed: 2 }), 100)).toHaveLength(1);
	expect(addMistake(list, mistake({ questionIndex: 5 }), 100)).toHaveLength(2);
});

it('keeps the last three mistakes of a topic with random values', () => {
	const add = (list: Mistake[], seed: number) => addMistake(list, mistake({ seed }), 100);
	const list = [1, 2, 3, 4, 5].reduce(add, addMistake([], mistake({ questionIndex: 0 }), 100));
	expect(list.map(({ seed, questionIndex }) => [seed, questionIndex])).toEqual([
		[1, 0],
		[3, undefined],
		[4, undefined],
		[5, undefined]
	]);
});

it('drops invalid entries', () => {
	const valid = addMistake([], mistake(), 100);
	const broken = [null, 3, {}, { ...valid[0], tool: 'toString' }, { ...valid[0], step: 3 }];
	expect(parseMistakes([...valid, ...broken])).toEqual(valid);
	expect(parseMistakes('x')).toEqual([]);
});
