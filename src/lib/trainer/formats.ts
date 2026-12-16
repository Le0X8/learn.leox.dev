import type { AnswerFormat } from './exercise';

/** Large numbers: allows grouping separators and powers of two. */
export const number: AnswerFormat = {
	control: 'text',
	help: 'Enter a number or an expression like 2^8 - 2.',
	normalize(input) {
		const text = input.trim();
		const power = /^2\s*(?:\^|\*\*)\s*(\d{1,2})(?:\s*[-−]\s*(\d+))?$/.exec(text);
		if (power) return String(2 ** Number(power[1]) - Number(power[2] ?? 0));
		// Grouping separators: 65,534 / 65.534 / 65 534
		return /^\d+$|^\d{1,3}([,. ]\d{3})+$/.test(text)
			? String(Number(text.replace(/[,. ]/g, '')))
			: null;
	}
};

export const wholeNumber: AnswerFormat = {
	control: 'text',
	help: 'Enter a whole number in every field.',
	width: 5,
	inputMode: 'numeric',
	normalize: (input) => (/^\s*\d{1,15}\s*$/.test(input) ? String(Number(input)) : null)
};

export const bit: AnswerFormat = {
	control: 'text',
	help: 'Enter 0 or 1 in every field.',
	width: 1,
	inputMode: 'numeric',
	normalize: (input) => (/^\s*[01]\s*$/.test(input) ? input.trim() : null)
};

/** Binary words; spaces between groups are allowed. */
export const bits: AnswerFormat = {
	control: 'text',
	help: 'Enter only zeros and ones, spaces are allowed.',
	width: 20,
	inputMode: 'numeric',
	normalize(input) {
		const text = input.replace(/\s/g, '');
		return /^[01]+$/.test(text) ? text : null;
	}
};

/** One of several answers; `options` in display order. */
export function choice(options: readonly string[], help = 'Choose an answer.'): AnswerFormat {
	return {
		control: 'choice',
		options,
		help,
		normalize: (input) => (options.includes(input) ? input : null)
	};
}

/** Any number of answers, one per line; `options` in display order. */
export function multipleChoice(options: readonly string[]): AnswerFormat {
	return {
		control: 'multiple',
		options,
		help: 'Select at least one answer.',
		normalize(input) {
			const selected = input.split('\n');
			return options.filter((option) => selected.includes(option)).join('\n') || null;
		}
	};
}

export const yesNo = choice(['yes', 'no'], 'Choose yes or no.');
