import { loadComponents, type ToolComponents } from './catalog';
import { QuestionSession } from './question-session.svelte';
import { runTypes, type RunQuestion, type RunResult, type RunType } from './runs';

/** A run in progress. */
export class RunSession extends QuestionSession {
	readonly type: RunType;
	readonly day: number;
	readonly hints: boolean;

	private constructor(
		type: RunType,
		questions: readonly RunQuestion[],
		day: number,
		components: ToolComponents
	) {
		super(questions, components);
		this.type = type;
		this.day = day;
		this.hints = runTypes[type].hints;
	}

	static async start(type: RunType, questions: readonly RunQuestion[], day: number) {
		const components = await loadComponents(questions.map(({ tool }) => tool));
		return new RunSession(type, questions, day, components);
	}

	get complete(): boolean {
		return this.answers.length === this.questions.length;
	}
	get closed(): boolean {
		return this.index === this.questions.length;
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
}
