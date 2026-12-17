import { Persisted, privatePrefix } from '#lib/persisted.svelte.js';
import {
	answer,
	chooseQuestion,
	fade,
	isWeak,
	lastDayOnTier,
	parseTopic,
	remaining,
	roundsDone,
	roundsForSolid,
	tierOf,
	weight,
	type QuestionSet,
	type Tier,
	type Topic
} from '#lib/mastery.js';
import {
	addTime,
	addToDay,
	countAttempt,
	failureRate,
	median,
	parseDays,
	parseRecent,
	parseReview,
	firstInterval,
	parseTimes,
	pickArea,
	sumCounts,
	type Counts,
	type Days,
	type Outcome,
	type PracticeSummary
} from '#lib/practice.js';
import { currentDay, parseDay } from '#lib/planner.js';
import {
	levels,
	randomSeed,
	replay,
	setOf,
	targetTime,
	type Difficulty,
	type Exercise,
	type ExerciseRef,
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
	/** Per difficulty: knowing a topic on easy says little about hard. As of the last attempt. */
	topics: Record<Difficulty, Record<Kind, Topic>>;
	/** Durations of recent correct first attempts, if their time mattered. */
	times: Record<Difficulty, Record<Kind, readonly number[]>>;
	days: Days;
}

export interface TopicState {
	/** After fading. */
	topic: Topic;
	set: QuestionSet;
	tier: Tier;
	/** See `lastDayOnTier`. */
	lastDay?: number;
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
	/** On the screen without an answer. Comes back after a reload, so that nothing jumps or is skipped. */
	readonly #open: Persisted<ExerciseRef<Kind> | undefined>;
	#last: Exercise<Kind, Visual> | undefined;

	constructor(definition: TrainerDefinition<Kind, Visual>) {
		this.definition = definition;
		this.allKinds = Object.keys(definition.kinds) as Kind[];
		this.#settings = new Persisted(`${definition.slug}:settings`, (stored) =>
			this.#parseSettings(stored)
		);
		this.#progress = new Persisted(`${definition.slug}:progress`, (stored) =>
			this.#parseProgress(stored)
		);
		// Not worth a sync
		this.#open = new Persisted(
			`${definition.slug}:open`,
			(stored) => this.#parseOpen(stored),
			privatePrefix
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

	/** The topic as it is known today, after fading. */
	topic(kind: Kind, difficulty: Difficulty): TopicState {
		const set = setOf(this.definition, kind, difficulty);
		const stored = this.progress.topics[difficulty][kind];
		const topic = fade(stored, set, currentDay());
		return {
			topic,
			set,
			tier: tierOf(topic, set),
			lastDay: lastDayOnTier(stored, set, currentDay())
		};
	}

	nextExercise(
		/** Only ask this kind, for a quest or a run. */
		only?: Kind,
		difficulty = this.settings.difficulty
	): Exercise<Kind, Visual> {
		const { kinds } = this.settings;
		const today = currentDay();
		const kind =
			only ??
			pickArea(kinds, (kind) => {
				const { topic, set } = this.topic(kind, difficulty);
				return weight(topic, set, today);
			});
		const { topic, set } = this.topic(kind, difficulty);
		const last = this.#last?.kind === kind ? this.#last.questionIndex : undefined;
		const question = chooseQuestion(topic, set, today, last);
		this.#last = this.replay({ kind, difficulty, seed: randomSeed(), questionIndex: question });
		return this.#last;
	}

	/** The exercise that was left without an answer, if it still fits the settings. */
	openExercise(only?: Kind): Exercise<Kind, Visual> | undefined {
		const open = this.#open.current;
		const { kinds, difficulty } = this.settings;
		if (!open || open.difficulty !== difficulty) return undefined;
		if (only ? open.kind !== only : !kinds.includes(open.kind)) return undefined;
		this.#last = this.replay(open);
		return this.#last;
	}

	/** Call it without an exercise once it is answered. */
	keepOpen(exercise?: Exercise<Kind, Visual>) {
		const { kind, difficulty, seed, questionIndex } = exercise ?? {};
		this.#open.current =
			kind && difficulty && seed !== undefined
				? { kind, difficulty, seed, questionIndex }
				: undefined;
	}

	/** Asks an earlier exercise again. */
	replay(exercise: ExerciseRef<Kind>): Exercise<Kind, Visual> {
		return replay(this.definition, exercise);
	}

	record(
		{
			kind,
			difficulty,
			questionIndex = 0
		}: Pick<Exercise, 'difficulty' | 'questionIndex'> & { kind: Kind },
		correct: boolean,
		/** Milliseconds, if the time matters. */
		time?: number
	) {
		const { streak, scores, topics, times, days } = this.progress;
		const slow = time !== undefined && time > targetTime(this.definition, { kind, difficulty });
		const outcome: Outcome = !correct ? 'failed' : slow ? 'slow' : 'correct';
		const { topic, set } = this.topic(kind, difficulty);
		this.#progress.current = {
			streak: correct ? streak + 1 : 0,
			scores: { ...scores, [kind]: countAttempt(scores[kind], outcome) },
			topics: {
				...topics,
				[difficulty]: {
					...topics[difficulty],
					[kind]: answer(topic, set, questionIndex, correct, currentDay())
				}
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
		const { streak, scores, times, days } = this.progress;
		const areas = levels.flatMap((difficulty) =>
			this.allKinds.map((kind) => ({
				kind,
				name: this.definition.kinds[kind],
				difficulty,
				...this.topic(kind, difficulty)
			}))
		);
		const count = (tier: Tier) => areas.filter((area) => area.tier === tier).length;
		return {
			counts: sumCounts(Object.values(scores)),
			streak,
			weakAreas: areas
				.filter(({ topic }) => isWeak(topic))
				.sort((a, b) => failureRate(b.topic.recent) - failureRate(a.topic.recent))
				.map(({ kind, name, difficulty }) => ({ kind, name, difficulty })),
			tiers: {
				mastered: count('mastered'),
				solid: count('solid'),
				progress: count('progress'),
				new: count('new')
			},
			remaining: areas.map(({ topic, set }) => remaining(topic, set, currentDay())),
			topics: areas.map(({ kind, name, difficulty, topic, set, tier, lastDay }) => ({
				kind,
				name,
				difficulty,
				tier,
				tried: this.progress.topics[difficulty][kind].recent.length > 0,
				weak: isWeak(topic),
				practicedToday: topic.review?.day === currentDay(),
				flawlessToday: topic.flawlessDays.includes(currentDay()),
				flawlessDays: topic.flawlessDays.length,
				target: targetTime(this.definition, { kind, difficulty }),
				missing: roundsForSolid * set.questions - roundsDone(topic, set),
				lastDay
			})),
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

	#parseOpen(stored: unknown): ExerciseRef<Kind> | undefined {
		const { kind, difficulty, seed, questionIndex } = asRecord(stored);
		const ref = {
			kind: this.allKinds.find((other) => other === kind),
			difficulty: levels.find((level) => level === difficulty)
		};
		if (!ref.kind || !ref.difficulty || !Number.isSafeInteger(seed)) return undefined;
		return {
			kind: ref.kind,
			difficulty: ref.difficulty,
			seed: seed as number,
			questionIndex: Number.isSafeInteger(questionIndex) ? (questionIndex as number) : undefined
		};
	}

	#parseProgress(stored: unknown): Progress<Kind> {
		const { streak, scores, topics, times, days: storedDays, ...older } = asRecord(stored);
		const days = parseDays(storedDays);
		// Older versions didn't store when an area was practiced, so it counts as the tool's last day.
		const lastDay = parseDay(Object.keys(days).at(-1) ?? '') ?? currentDay();
		const entry = (source: unknown, difficulty: Difficulty, kind: Kind) =>
			asRecord(asRecord(source)[difficulty])[kind];
		return {
			streak: asCount(streak),
			scores: this.#byKind((kind) => parseCounts(asRecord(scores)[kind])),
			topics: byDifficulty((difficulty) =>
				this.#byKind((kind) => {
					const topic = asRecord(entry(topics, difficulty, kind));
					// Older versions stored these two on their own, and the oldest one no reviews at all.
					const recent = parseRecent(topic.recent ?? entry(older.recent, difficulty, kind));
					const review = parseReview(topic.review ?? entry(older.reviews, difficulty, kind)) ?? {
						day: lastDay,
						interval: firstInterval
					};
					return parseTopic(topic, setOf(this.definition, kind, difficulty), recent, review);
				})
			),
			times: byDifficulty((difficulty) =>
				this.#byKind((kind) => parseTimes(entry(times, difficulty, kind)))
			),
			days
		};
	}
}
