import type { Component } from 'svelte';
import { tools, type ToolProps, type ToolSlug } from './catalog';
import { isInterrupted, type RunQuestion, type RunResult, type RunType } from './runs';

export interface RunAnswer {
	correct: boolean;
	/** Milliseconds */
	time: number;
}

type Components = Partial<Record<ToolSlug, Component<ToolProps>>>;

/** A run in progress. It isn't saved, as it has to be done in one go. */
export class RunSession {
	readonly type: RunType;
	readonly questions: readonly RunQuestion[];
	readonly day: number;
	readonly #components: Components;

	index = $state(0);
	answers = $state.raw<readonly RunAnswer[]>([]);
	interrupted = $state(false);

	#lastInput = Date.now();
	#hiddenSince: number | undefined;
	#away = 0;

	private constructor(
		type: RunType,
		questions: readonly RunQuestion[],
		day: number,
		components: Components
	) {
		this.type = type;
		this.questions = questions;
		this.day = day;
		this.#components = components;
	}

	/** Loads all tools first, so that nothing has to load during the run. */
	static async start(type: RunType, questions: readonly RunQuestion[], day: number) {
		const slugs = questions
			.map(({ tool }) => tool)
			.filter((tool, index, all) => all.indexOf(tool) === index);
		const loaded = await Promise.all(
			slugs.map(async (slug) => [slug, (await tools[slug].load()).default] as const)
		);
		return new RunSession(type, questions, day, Object.fromEntries(loaded));
	}

	get question(): RunQuestion {
		return this.questions[this.index];
	}
	get component(): Component<ToolProps> {
		return this.#components[this.question.tool]!;
	}
	/** All questions are answered, even if the last solution is still shown. */
	get complete(): boolean {
		return this.answers.length === this.questions.length;
	}
	/** The user has seen everything. */
	get closed(): boolean {
		return this.index === this.questions.length;
	}
	get correct(): number {
		return this.answers.filter(({ correct }) => correct).length;
	}
	get time(): number {
		return this.answers.reduce((sum, { time }) => sum + time, 0);
	}
	/** Target time of the first questions. */
	target(count: number): number {
		return this.questions.slice(0, count).reduce((sum, { target }) => sum + target, 0);
	}
	get result(): RunResult {
		return {
			day: this.day,
			type: this.type,
			correct: this.correct,
			time: Math.round(this.time),
			target: Math.round(this.target(this.questions.length))
		};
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
	/** Ends the run if there was a break. Call this now and then. */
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
