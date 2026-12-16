import { expect, it } from 'vitest';
import { check } from './exercise';
import { quizGenerators, type Question } from './quiz';

const question = (text: string): Question => ({
	text,
	answer: 'a',
	wrong: ['b', 'c', 'd'],
	why: 'because'
});

it('asks the given question, and knows how many there are', () => {
	const pool = ['1', '2', '3', '4'].map(question);
	const { topic } = quizGenerators({ topic: { easy: pool, medium: pool, hard: pool.slice(1) } });
	expect(topic.questions).toEqual({ easy: 4, medium: 4, hard: 3 });
	expect(topic(Math.random, 'easy', 2)).toMatchObject({ question: '3', questionIndex: 2 });
	expect(topic(Math.random, 'hard', 2)).toMatchObject({ question: '4', questionIndex: 2 });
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
