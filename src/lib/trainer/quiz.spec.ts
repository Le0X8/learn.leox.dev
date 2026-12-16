import { expect, it } from 'vitest';
import { check } from './exercise';
import { quizGenerators, type Question } from './quiz';

const question = (text: string): Question => ({
	text,
	answer: 'a',
	wrong: ['b', 'c', 'd'],
	why: 'because'
});

it('asks every question once before repeating any, and never twice in a row', () => {
	const pool = ['1', '2', '3', '4'].map(question);
	const { topic } = quizGenerators({ topic: { easy: pool, medium: pool, hard: pool } });
	const asked = Array.from({ length: 400 }, () => topic(Math.random, 'easy').question);
	for (let start = 0; start < asked.length; start += 4)
		expect(new Set(asked.slice(start, start + 4)).size).toBe(4);
	for (let index = 1; index < asked.length; index++)
		expect(asked[index]).not.toBe(asked[index - 1]);
});

it('only accepts exactly the correct options of a multiple choice question', () => {
	const pool = [{ text: '?', correct: ['a', 'b'], wrong: ['c', 'd'], why: 'because' }];
	const { topic } = quizGenerators({ topic: { easy: pool, medium: pool, hard: pool } });
	const [field] = topic(Math.random, 'hard').fields!;
	expect(check(field, 'b\na').status).toBe('correct');
	expect(check(field, 'a\nb').status).toBe('correct');
	expect(check(field, 'a').status).toBe('wrong');
	expect(check(field, 'a\nb\nc').status).toBe('wrong');
	expect(check(field, '').status).toBe('malformed');
});
