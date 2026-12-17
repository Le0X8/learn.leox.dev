import {
	int,
	pick,
	shuffle,
	type Difficulty,
	type Field,
	type Generator,
	type Rng,
	type TrainerDefinition
} from './exercise';
import { choice, multipleChoice } from './formats';

interface QuestionText {
	text: string;
	/** Code the question refers to. */
	code?: string;
	/** Why the answer is right, or what is wrong with a tempting one. */
	why: string;
}

/** Single choice. `Backticks` set code in all texts. */
export interface Question extends QuestionText {
	answer: string;
	/** Usually three. */
	wrong: readonly string[];
}

/** Multiple choice: all correct options have to be selected, and no other. */
export interface MultipleQuestion extends QuestionText {
	correct: readonly string[];
	wrong: readonly string[];
}

type AnyQuestion = Question | MultipleQuestion;

/** Questions with random values are functions. */
export type QuestionSource = AnyQuestion | ((rng: Rng) => AnyQuestion);

function answerField(rng: Rng, question: AnyQuestion): Field {
	const field = { id: 'answer', label: 'Answer' };
	if ('answer' in question) {
		const { answer, wrong } = question;
		return { ...field, format: choice(shuffle(rng, [answer, ...wrong])), answer };
	}
	const { correct, wrong } = question;
	const format = multipleChoice(shuffle(rng, [...correct, ...wrong]));
	return { ...field, format, answer: format.normalize(correct.join('\n'))! };
}

/** Progress is stored by position, so add new questions at the end of a list. */
export function quizGenerators<Kind extends string>(
	questions: Record<Kind, Record<Difficulty, readonly QuestionSource[]>>
): TrainerDefinition<Kind, never>['generators'] {
	const generatorFor = (pools: Record<Difficulty, readonly QuestionSource[]>) => {
		const generator: Generator<Kind, never> = (
			rng,
			difficulty,
			questionIndex = int(rng, 0, pools[difficulty].length - 1)
		) => {
			const source = pools[difficulty][questionIndex];
			const question = typeof source === 'function' ? source(rng) : source;
			const { text, code, why } = question;
			return {
				questionIndex,
				question: text,
				code,
				fields: [answerField(rng, question)],
				explanation: [why]
			};
		};
		generator.questions = {
			easy: pools.easy.length,
			medium: pools.medium.length,
			hard: pools.hard.length
		};
		return generator;
	};
	return Object.fromEntries(
		Object.entries<Record<Difficulty, readonly QuestionSource[]>>(questions).map(
			([kind, pools]) => [kind, generatorFor(pools)]
		)
	) as TrainerDefinition<Kind, never>['generators'];
}

/**
 * One question per item: to which of the categories does it belong?
 * Multiple choice questions among them stay as they are.
 */
export function classify<Category extends string>(
	prompt: string,
	categories: readonly Category[],
	items: readonly ({ text: string; answer: Category; why: string } | MultipleQuestion)[]
): QuestionSource[] {
	return items.map((item) => {
		if ('correct' in item) return item;
		const { text, answer, why } = item;
		return {
			text: `${prompt} ${text}`,
			answer,
			wrong: categories.filter((category) => category !== answer),
			why
		};
	});
}

/** Several statements at once, each of which belongs to one of two categories. */
export function statements<Category extends string>(
	question: string,
	categories: readonly [Category, Category],
	items: Record<Difficulty, readonly { text: string; answer: Category; why: string }[]>
) {
	const format = choice(categories, 'Choose an answer for every statement.');
	return (rng: Rng, difficulty: Difficulty) => {
		// Both categories should come up, so that answering all the same is never right.
		const sides = categories.map((category) =>
			shuffle(
				rng,
				items[difficulty].filter(({ answer }) => answer === category)
			)
		);
		const major = pick(rng, [0, 1]);
		const chosen = shuffle(rng, [...sides[major].slice(0, 2), ...sides[1 - major].slice(0, 1)]);
		return {
			question,
			fields: chosen.map(({ text, answer }, index) => ({
				id: `statement-${index}`,
				label: text,
				format,
				answer
			})),
			explanation: chosen.map(({ why }) => why)
		};
	};
}
