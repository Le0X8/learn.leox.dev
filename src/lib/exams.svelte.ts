import { loadTrainer, type ToolSlug } from './catalog';
import { finishExam, type Reward } from './daily.svelte';
import {
	deadline,
	grade,
	isAnswered,
	parsePaper,
	parseResults,
	sum,
	type ExamAnswers,
	type ExamPaper,
	type ExamQuestion,
	type ExamResult
} from './exam';
import { Persisted } from './persisted.svelte';
import { dayAt } from './planner';
import { targetTime } from './trainer/exercise';
import { recordAnswer } from './trainer/record-answer';

interface Stored {
	/** By course: the one being written, or the last one that was handed in. */
	papers: Partial<Record<string, ExamPaper>>;
	/** All exams that were handed in, oldest first. */
	results: ExamResult[];
}

const stored = new Persisted<Stored>('exams', (value) => {
	const { papers, results } = (value ?? {}) as Partial<Record<keyof Stored, unknown>>;
	return {
		papers: Object.fromEntries(
			Object.entries(papers ?? {}).flatMap(([course, value]) => {
				const paper = parsePaper(value);
				return paper ? [[course, paper]] : [];
			})
		),
		results: parseResults(results)
	};
});

const save = (paper: ExamPaper) =>
	(stored.current = {
		...stored.current,
		papers: { ...stored.current.papers, [paper.course]: paper }
	});

export const exams = {
	paper(course: string): ExamPaper | undefined {
		return stored.current.papers[course];
	},
	results(course: string): ExamResult[] {
		return stored.current.results.filter((result) => result.course === course);
	},
	start(course: string, questions: readonly ExamQuestion[]) {
		save({ course, startedAt: Date.now(), questions, answers: questions.map(() => ({})) });
	},
	/** Ignored once the exam is handed in. */
	answer(course: string, position: number, answers: ExamAnswers) {
		const paper = this.paper(course);
		if (!paper || paper.earned) return;
		const before = paper.answers[position];
		const keys = Object.keys({ ...before, ...answers });
		if (keys.every((key) => (before[key] ?? '') === (answers[key] ?? ''))) return;
		save({ ...paper, answers: paper.answers.with(position, answers) });
	},
	/**
	 * Grades the exam. Every question with an answer also counts as an exercise; the others just earn
	 * no points, as they may only be empty because the time was up.
	 */
	async handIn(course: string): Promise<Reward[]> {
		const slugs = [...(this.paper(course)?.questions ?? [])].map(({ tool }) => tool);
		const trainers = Object.fromEntries(
			await Promise.all(
				slugs
					.filter((slug, index) => slugs.indexOf(slug) === index)
					.map(async (slug) => [slug, await loadTrainer(slug)] as const)
			)
		) as Partial<Record<ToolSlug, Awaited<ReturnType<typeof loadTrainer>>>>;

		// Another tab may have been faster.
		stored.reload();
		const paper = this.paper(course);
		if (!paper || paper.earned) return [];
		const answered: (() => Reward[])[] = [];
		const earned = paper.questions.map((question, position) => {
			const trainer = trainers[question.tool];
			// Its kind may be gone since an update of the site.
			if (!trainer?.allKinds.includes(question.kind)) return 0;
			const exercise = trainer.replay(question);
			const answers = paper.answers[position];
			const { correct, earned } = grade(exercise, answers, question.points);
			// Takes exactly the target time, as it wasn't measured.
			const time = targetTime(trainer.definition, exercise);
			if (isAnswered(answers))
				answered.push(() => recordAnswer(trainer, exercise, correct, time, false));
			return earned;
		});
		const end = Math.min(Date.now(), deadline(paper));
		const result: ExamResult = {
			course,
			day: dayAt(end),
			points: sum(earned),
			total: sum(paper.questions.map(({ points }) => points)),
			time: end - paper.startedAt
		};
		const isFirst = !this.results(course).some(({ day }) => day === result.day);
		// Before anything else, so that nothing can count twice.
		save({ ...paper, earned });
		stored.current = { ...stored.current, results: [...stored.current.results, result] };

		const rewards = answered.flatMap((record) => record());
		return finishExam(result, isFirst, rewards);
	}
};
