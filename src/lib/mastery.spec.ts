import { describe, expect, it } from 'vitest';
import {
	answer,
	chooseQuestion,
	fade,
	lastDayOnTier,
	newTopic,
	parseTopic,
	randomSet,
	remaining,
	untilSolid,
	tierOf,
	weight,
	type QuestionSet,
	type Topic
} from './mastery';
import { firstInterval, forgottenAfter } from './practice';

const quiz: QuestionSet = { questions: 4, size: 4 };

/** Answers all questions of a set correctly on one day. */
const completeSet = (topic: Topic, set: QuestionSet, day: number) =>
	Array.from({ length: set.size }).reduce<Topic>(
		(current, _, index) => answer(current, set, index % set.questions, true, day),
		topic
	);
const setsOn = (set: QuestionSet, ...days: number[]) =>
	days.reduce((topic, day) => completeSet(topic, set, day), newTopic);

describe('tiers', () => {
	it('needs three correct answers to every question to be solid', () => {
		expect(tierOf(newTopic, quiz)).toBe('new');
		expect(tierOf(setsOn(quiz, 1), quiz)).toBe('progress');
		expect(tierOf(setsOn(quiz, 1, 1), quiz)).toBe('progress');
		expect(tierOf(setsOn(quiz, 1, 1, 1), quiz)).toBe('solid');
		expect(tierOf(setsOn(randomSet, 1), randomSet)).toBe('solid');
	});

	it.each([quiz, randomSet])('needs flawless sets on three different days: %o', (set) => {
		expect(tierOf(setsOn(set, 1, 1, 1, 1, 1), set)).toBe('solid');
		expect(tierOf(setsOn(set, 1, 1, 2), set)).toBe('solid');
		expect(tierOf(setsOn(set, 1, 2, 3), set)).toBe('mastered');
	});

	it('does not count a set with a mistake as flawless', () => {
		let topic = answer(setsOn(quiz, 1, 2), quiz, 0, true, 3);
		topic = answer(topic, quiz, 1, false, 3);
		for (const question of [1, 2, 3]) topic = answer(topic, quiz, question, true, 3);
		expect(topic.flawlessDays).toEqual([1, 2]);
		// The set starts over, so the first question is needed again.
		topic = answer(topic, quiz, 0, true, 3);
		expect(tierOf(topic, quiz)).toBe('mastered');
	});

	it('drops to solid with one mistake, and to in progress with many', () => {
		const slip = answer(setsOn(quiz, 1, 2, 3), quiz, 0, false, 4);
		expect(tierOf(slip, quiz)).toBe('solid');
		expect(tierOf(completeSet(slip, quiz, 4), quiz)).toBe('mastered');
		const twice = answer(slip, quiz, 1, false, 4);
		expect(tierOf(twice, quiz)).toBe('solid');
		const often = answer(twice, quiz, 2, false, 4);
		expect(tierOf(often, quiz)).toBe('progress');
		expect(often.flawlessDays).toEqual([]);
	});
});

describe('fading', () => {
	it('loses one tier after another', () => {
		const topic = setsOn(quiz, 1, 2, 3);
		const end = topic.review!.day + topic.review!.interval;
		const tierOn = (day: number) => tierOf(fade(topic, quiz, day), quiz);
		expect(tierOn(end)).toBe('mastered');
		expect(tierOn(end + 1)).toBe('solid');
		expect(tierOn(end + forgottenAfter + 1)).toBe('progress');
		expect(tierOn(end + 2 * forgottenAfter + 1)).toBe('new');
		expect(tierOn(end + 5000)).toBe('new');
	});

	it('forgets topics in progress after four weeks', () => {
		const topic = answer(newTopic, quiz, 0, false, 1);
		expect(fade(topic, quiz, 1 + forgottenAfter)).toBe(topic);
		expect(fade(topic, quiz, 2 + forgottenAfter)).toBe(newTopic);
	});

	it('knows the last day on a tier', () => {
		const topic = setsOn(quiz, 1, 2, 3);
		const end = topic.review!.day + topic.review!.interval;
		expect(lastDayOnTier(topic, quiz, 3)).toBe(end);
		expect(lastDayOnTier(topic, quiz, end + 1)).toBe(end + forgottenAfter);
		expect(lastDayOnTier(topic, quiz, end + 2 * forgottenAfter + 1)).toBeUndefined();
		for (const day of [end, end + forgottenAfter]) {
			const tier = (today: number) => tierOf(fade(topic, quiz, today), quiz);
			expect(tier(day)).not.toBe(tier(day + 1));
		}
	});

	it('gets a lost tier back with one more set', () => {
		const solid = fade(setsOn(quiz, 1, 2, 3), quiz, 30);
		expect(tierOf(solid, quiz)).toBe('solid');
		expect(tierOf(completeSet(solid, quiz, 30), quiz)).toBe('mastered');
		const progress = fade(setsOn(quiz, 1, 1, 1), quiz, 2 + firstInterval);
		expect(tierOf(progress, quiz)).toBe('progress');
		expect(tierOf(completeSet(progress, quiz, 30), quiz)).toBe('solid');
	});
});

describe('choosing', () => {
	it('completes the set before asking anything again', () => {
		let topic = newTopic;
		let last: number | undefined;
		const asked = Array.from({ length: 12 }, () => {
			last = chooseQuestion(topic, quiz, 1, last);
			topic = answer(topic, quiz, last, true, 1);
			return last;
		});
		for (let start = 0; start < 12; start += 4)
			expect(new Set(asked.slice(start, start + 4)).size).toBe(4);
		expect(tierOf(topic, quiz)).toBe('solid');
	});

	it('does not repeat a question right after a mistake', () => {
		const topic = answer(setsOn(quiz, 1), quiz, 2, false, 2);
		for (let i = 0; i < 20; i++) expect(chooseQuestion(topic, quiz, 2, 2)).not.toBe(2);
		expect(chooseQuestion(newTopic, { questions: 1, size: 3 }, 1, 0)).toBe(0);
	});

	it('asks for failing topics the most and for mastered ones the least', () => {
		const failing = answer(newTopic, quiz, 0, false, 1);
		const ranked = [failing, newTopic, setsOn(quiz, 1, 1, 1), setsOn(quiz, 1, 2, 3)];
		const weights = ranked.map((topic) => weight(topic, quiz, 4));
		expect(weights).toEqual(weights.toSorted((a, b) => b - a));
		expect(new Set(weights).size).toBe(4);
	});
});

it('counts what is left until a topic is mastered', () => {
	expect(remaining(newTopic, quiz, 1)).toMatchObject({ answers: 12, days: 3 });
	expect(remaining(answer(newTopic, quiz, 0, true, 1), quiz, 1)).toMatchObject({ answers: 11 });
	expect(remaining(setsOn(quiz, 1, 1, 1), quiz, 1)).toMatchObject({ answers: 8, days: 2 });
	expect(remaining(setsOn(quiz, 1, 2, 3), quiz, 3)).toMatchObject({ answers: 0, days: 0 });
	// Solid is possible within a day, and solid topics are done.
	const left = [newTopic, setsOn(quiz, 1, 2, 3)].map((topic) => remaining(topic, quiz, 3));
	expect(untilSolid(left)).toMatchObject([
		{ answers: 12, days: 1 },
		{ answers: 0, days: 0 }
	]);
});

it('reads data of older versions and drops invalid data', () => {
	const recent = [true, true, true, false, true];
	const old = parseTopic(undefined, quiz, recent, { day: 1, interval: 7 });
	expect(old.correct).toEqual([1, 1, 1, 1]);
	expect(old.flawlessDays).toEqual([]);
	expect(tierOf(parseTopic(undefined, randomSet, recent, undefined), randomSet)).toBe('solid');
	expect(
		parseTopic({ correct: [1, 'x', -1], run: 3, flawlessDays: [2, 2] }, quiz, [true], undefined)
	).toMatchObject({ correct: [1], run: { day: 0, questions: [] }, flawlessDays: [2] });
	const topic = setsOn(quiz, 1, 2);
	expect(parseTopic(JSON.parse(JSON.stringify(topic)), quiz, topic.recent, topic.review)).toEqual(
		topic
	);
});
