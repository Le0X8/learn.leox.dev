import {
	pick,
	shuffle,
	type Difficulty,
	type Field,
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

/** Deals all questions in random order before any of them comes up again. */
function createDeck(sources: readonly QuestionSource[]) {
	let remaining: QuestionSource[] = [];
	let last: QuestionSource | undefined;
	return (rng: Rng): AnyQuestion => {
		if (!remaining.length) {
			remaining = shuffle(rng, sources);
			// Questions are taken from the end.
			if (remaining.at(-1) === last) remaining.reverse();
		}
		last = remaining.pop()!;
		return typeof last === 'function' ? last(rng) : last;
	};
}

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

export function quizGenerators<Kind extends string>(
	questions: Record<Kind, Record<Difficulty, readonly QuestionSource[]>>
): TrainerDefinition<Kind, never>['generators'] {
	const generatorFor = (pools: Record<Difficulty, readonly QuestionSource[]>) => {
		const decks = {
			easy: createDeck(pools.easy),
			medium: createDeck(pools.medium),
			hard: createDeck(pools.hard)
		};
		return (rng: Rng, difficulty: Difficulty) => {
			const question = decks[difficulty](rng);
			const { text, code, why } = question;
			return {
				question: text,
				code,
				fields: [answerField(rng, question)],
				explanation: [why]
			};
		};
	};
	return Object.fromEntries(
		Object.entries<Record<Difficulty, readonly QuestionSource[]>>(questions).map(
			([kind, pools]) => [kind, generatorFor(pools)]
		)
	) as TrainerDefinition<Kind, never>['generators'];
}

/** One question per item: to which of the categories does it belong? */
export function classify<Category extends string>(
	prompt: string,
	categories: readonly Category[],
	items: readonly { text: string; answer: Category; why: string }[]
): QuestionSource[] {
	return items.map(({ text, answer, why }) => ({
		text: `${prompt} ${text}`,
		answer,
		wrong: categories.filter((category) => category !== answer),
		why
	}));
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
