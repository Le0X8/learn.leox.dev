import { bossRanks, bossTime, type BossFight } from './boss';
import { loadComponents, type ToolComponents } from './catalog';
import { QuestionSession } from './question-session.svelte';
import type { RunQuestion } from './runs';
import { Stopwatch } from './stopwatch';

type Fight = Pick<BossFight, 'day' | 'course' | 'group' | 'rank'>;

/** A boss fight in progress. The clock only runs while a question is open, not while reading solutions. */
export class BossSession extends QuestionSession {
	readonly hints = false;
	readonly fight: Fight;
	/** Milliseconds for all questions. */
	readonly limit: number;

	/** Milliseconds, updated by `tick`. */
	left = $state(0);
	#timeUp = $state(false);
	#closed = $state(false);
	/** Of the current question. */
	#clock = new Stopwatch();

	private constructor(fight: Fight, questions: readonly RunQuestion[], components: ToolComponents) {
		super(questions, components);
		this.fight = fight;
		this.limit = bossTime(questions, fight.rank);
		this.left = this.limit;
		this.#clock.start();
	}

	static async start(fight: Fight, questions: readonly RunQuestion[]) {
		const components = await loadComponents(questions.map(({ tool }) => tool));
		return new BossSession(fight, questions, components);
	}

	get health(): number {
		return bossRanks[this.fight.rank].health;
	}
	/** Mistakes that are still possible without losing. */
	get spare(): number {
		return this.questions.length - this.health - this.mistakes.length;
	}
	get won(): boolean {
		return this.correct >= this.health;
	}
	get timeUp(): boolean {
		return this.#timeUp;
	}
	get complete(): boolean {
		return this.won || this.#timeUp || this.spare < 0;
	}
	get closed(): boolean {
		return this.#closed;
	}
	get result(): BossFight {
		const time = Math.min(this.limit, Math.round(this.limit - this.left));
		return { ...this.fight, hits: this.correct, time, won: this.won };
	}

	override answer(correct: boolean, time: number) {
		super.answer(correct, time);
		this.#clock.stop();
		this.left = Math.max(0, this.limit - this.time);
		if (!this.left && !this.won) this.#timeUp = true;
	}
	override next() {
		if (this.complete) this.#closed = true;
		else {
			super.next();
			this.#clock = new Stopwatch();
			this.#clock.start();
		}
	}
	override setHidden(hidden: boolean) {
		super.setHidden(hidden);
		if (hidden) this.#clock.pause();
		else this.#clock.start();
	}
	/** Moves the clock. Returns whether the time ran out just now. */
	tick(): boolean {
		if (this.complete || this.interrupted || this.answers.length > this.index) return false;
		this.left = Math.max(0, this.limit - this.time - this.#clock.elapsed);
		if (this.left) return false;
		this.#timeUp = true;
		this.#closed = true;
		return true;
	}
}
