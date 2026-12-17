import type { Component } from 'svelte';
import type { ToolComponents, ToolProps } from './catalog';
import { isInterrupted, type RunQuestion } from './runs';

export interface SessionAnswer {
	correct: boolean;
	/** Milliseconds */
	time: number;
}

/** Questions that have to be answered in one go: a run or a boss fight. It isn't saved. */
export abstract class QuestionSession {
	readonly questions: readonly RunQuestion[];
	abstract readonly hints: boolean;
	readonly #components: ToolComponents;

	index = $state(0);
	answers = $state.raw<readonly SessionAnswer[]>([]);
	interrupted = $state(false);

	#lastInput = Date.now();
	#hiddenSince: number | undefined;
	#away = 0;

	/** All tools have to be loaded, so that nothing has to load in between. */
	protected constructor(questions: readonly RunQuestion[], components: ToolComponents) {
		this.questions = questions;
		this.#components = components;
	}

	/** The result is certain, even if the last solution is still shown. */
	abstract get complete(): boolean;
	/** The user has seen everything. */
	abstract get closed(): boolean;

	get running(): boolean {
		return !this.closed && !this.interrupted;
	}
	get question(): RunQuestion {
		return this.questions[this.index];
	}
	get component(): Component<ToolProps> {
		return this.#components[this.question.tool]!;
	}
	get correct(): number {
		return this.answers.filter(({ correct }) => correct).length;
	}
	get time(): number {
		return this.answers.reduce((sum, { time }) => sum + time, 0);
	}
	get mistakes(): RunQuestion[] {
		return this.questions.filter((_, index) => this.answers[index]?.correct === false);
	}

	answer(correct: boolean, time: number) {
		this.answers = [...this.answers, { correct, time }];
	}
	next() {
		this.index++;
	}

	/** Call this for every sign of life. */
	noteInput() {
		// Right after a long break, it comes before the next check.
		this.check();
		this.#lastInput = Date.now();
	}
	setHidden(hidden: boolean) {
		if (hidden) this.#hiddenSince ??= Date.now();
		else if (this.#hiddenSince !== undefined) {
			this.#away += Date.now() - this.#hiddenSince;
			this.#hiddenSince = undefined;
			this.check();
			this.#lastInput = Date.now();
		}
	}
	/** Ends the session if there was a break. Call this now and then. */
	check() {
		if (this.complete || this.interrupted) return;
		const now = Date.now();
		this.interrupted = isInterrupted({
			away: this.#away + (this.#hiddenSince === undefined ? 0 : now - this.#hiddenSince),
			idle: now - this.#lastInput,
			target: this.question.target
		});
	}
}
