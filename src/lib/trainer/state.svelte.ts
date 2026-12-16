import { Persisted } from '#lib/persisted.svelte.js';
import {
	addAttempt,
	addTime,
	addToDay,
	countAttempt,
	failureRate,
	median,
	parseDays,
	parseRecent,
	parseTimes,
	pickArea,
	rate,
	sumCounts,
	type Counts,
	type Days,
	type Outcome,
	type PracticeSummary,
	type Recent
} from '#lib/practice.js';
import {
	generate,
	levels,
	targetTime,
	type Difficulty,
	type Exercise,
	type TrainerDefinition
} from './exercise';

interface Settings<Kind extends string> {
	difficulty: Difficulty;
	/** Enabled kinds. */
	kinds: Kind[];
}

interface Progress<Kind extends string> {
	streak: number;
	/** All-time first attempts, across difficulties. */
	scores: Record<Kind, Counts>;
	/** Basis for adaptive practice. Per difficulty: being solid on easy says little about hard. */
	recent: Record<Difficulty, Record<Kind, Recent>>;
	/** Durations of recent correct first attempts, recorded while time tracking is on. */
	times: Record<Difficulty, Record<Kind, readonly number[]>>;
	days: Days;
}

const asRecord = (value: unknown) =>
	(typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
const asCount = (value: unknown) =>
	Number.isSafeInteger(value) ? Math.max(0, value as number) : 0;

function parseCounts(stored: unknown): Counts {
	const { correct, slow, failed, total } = asRecord(stored);
	return {
		correct: asCount(correct),
		slow: asCount(slow),
		// Older versions stored the total instead of the failures.
		failed: failed === undefined ? asCount(asCount(total) - asCount(correct)) : asCount(failed)
	};
}

function byDifficulty<T>(value: (difficulty: Difficulty) => T): Record<Difficulty, T> {
	return { easy: value('easy'), medium: value('medium'), hard: value('hard') };
}

/** Saved settings and progress of one exercise tool, and the choice of the next exercise. */
export class TrainerState<Kind extends string, Visual> {
	readonly definition: TrainerDefinition<Kind, Visual>;
	readonly allKinds: Kind[];
	readonly #settings: Persisted<Settings<Kind> & { known: Kind[] }>;
	readonly #progress: Persisted<Progress<Kind>>;

	constructor(definition: TrainerDefinition<Kind, Visual>) {
		this.definition = definition;
		this.allKinds = Object.keys(definition.kinds) as Kind[];
		this.#settings = new Persisted(`${definition.slug}:settings`, (stored) =>
			this.#parseSettings(stored)
		);
		this.#progress = new Persisted(`${definition.slug}:progress`, (stored) =>
			this.#parseProgress(stored)
		);
	}

	get settings(): Settings<Kind> {
		return this.#settings.current;
	}

	get progress(): Progress<Kind> {
		return this.#progress.current;
	}

	updateSettings(changes: Partial<Settings<Kind>>) {
		this.#settings.current = { ...this.#settings.current, ...changes };
	}

	nextExercise(): Exercise<Kind, Visual> {
		const { kinds, difficulty } = this.settings;
		const recent = this.progress.recent[difficulty];
		return generate(
			this.definition,
			pickArea(kinds, (kind) => recent[kind]),
			difficulty
		);
	}

	record(
		{ kind, difficulty }: Pick<Exercise<Kind>, 'kind' | 'difficulty'>,
		correct: boolean,
		/** Milliseconds, if time tracking is on. */
		time?: number
	) {
		const { streak, scores, recent, times, days } = this.progress;
		const slow = time !== undefined && time > targetTime(this.definition, { kind, difficulty });
		const outcome: Outcome = !correct ? 'failed' : slow ? 'slow' : 'correct';
		const attempts = recent[difficulty];
		this.#progress.current = {
			streak: correct ? streak + 1 : 0,
			scores: { ...scores, [kind]: countAttempt(scores[kind], outcome) },
			recent: {
				...recent,
				[difficulty]: { ...attempts, [kind]: addAttempt(attempts[kind], correct) }
			},
			times:
				correct && time !== undefined
					? {
							...times,
							[difficulty]: {
								...times[difficulty],
								[kind]: addTime(times[difficulty][kind], time)
							}
						}
					: times,
			days: addToDay(days, outcome, time)
		};
	}

	summarize(): PracticeSummary {
		const { streak, scores, recent, times, days } = this.progress;
		const areas = levels.flatMap((difficulty) =>
			this.allKinds.map((kind) => ({
				name: this.definition.kinds[kind],
				difficulty,
				recent: recent[difficulty][kind]
			}))
		);
		return {
			counts: sumCounts(Object.values(scores)),
			streak,
			weakAreas: areas
				.filter((area) => rate(area.recent) === 'weak')
				.sort((a, b) => failureRate(b.recent) - failureRate(a.recent))
				.map(({ name, difficulty }) => ({ name, difficulty })),
			areas: {
				solid: areas.filter((area) => rate(area.recent) === 'solid').length,
				inProgress: areas.filter((area) => area.recent.length && rate(area.recent) !== 'solid')
					.length,
				total: areas.length
			},
			days,
			medianTime: median(Object.values<readonly number[]>(times[this.settings.difficulty]).flat())
		};
	}

	#byKind<T>(value: (kind: Kind) => T) {
		return Object.fromEntries(this.allKinds.map((kind) => [kind, value(kind)])) as Record<Kind, T>;
	}

	#parseSettings(stored: unknown) {
		const { difficulty, kinds, known } = asRecord(stored);
		const added: readonly string[] = this.definition.kindsAddedLater ?? [];
		const isNew = (kind: Kind) =>
			Array.isArray(known) ? !known.includes(kind) : added.includes(kind);
		const enabled = this.allKinds.filter(
			(kind) => !Array.isArray(kinds) || kinds.includes(kind) || isNew(kind)
		);
		return {
			difficulty: levels.find((level) => level === difficulty) ?? 'easy',
			kinds: enabled.length ? enabled : this.allKinds,
			known: this.allKinds
		};
	}

	#parseProgress(stored: unknown): Progress<Kind> {
		const { streak, scores, recent, times, days } = asRecord(stored);
		const entry = (source: unknown, difficulty: Difficulty, kind: Kind) =>
			asRecord(asRecord(source)[difficulty])[kind];
		return {
			streak: asCount(streak),
			scores: this.#byKind((kind) => parseCounts(asRecord(scores)[kind])),
			recent: byDifficulty((difficulty) =>
				this.#byKind((kind) => parseRecent(entry(recent, difficulty, kind)))
			),
			times: byDifficulty((difficulty) =>
				this.#byKind((kind) => parseTimes(entry(times, difficulty, kind)))
			),
			days: parseDays(days)
		};
	}
}
