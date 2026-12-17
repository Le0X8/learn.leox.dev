import {
	int,
	pick,
	type Difficulty,
	type Field,
	type Rng,
	type TrainerDefinition
} from '#lib/trainer/exercise.js';
import { choice, wholeNumber } from '#lib/trainer/formats.js';
import { quizGenerators } from '#lib/trainer/quiz.js';
import { grow, lose, simulate, type Loss, type Phase, type Round, type State } from './window';
import { evolution, fairShare } from './evolution';

export interface Figure {
	rounds: Round[];
	/** Shows phases and thresholds. */
	solved: boolean;
}

const phases: Phase[] = ['slow start', 'congestion avoidance', 'fast recovery'];
const causes: Loss[] = ['timeout', 'three duplicate ACKs'];
const phaseFormat = choice(phases);

function randomRounds(rng: Rng, difficulty: Difficulty): Round[] {
	const threshold = pick(rng, difficulty === 'easy' ? [8, 12, 16] : [10, 12, 14, 16, 18, 24]);
	const first = threshold + int(rng, 2, 4) * 2;
	const losses = [{ at: first, loss: pick(rng, causes), duplicates: int(rng, 1, 2) }];
	if (difficulty === 'hard')
		losses.push({
			// Even, so half of it is a whole number.
			at: Math.ceil(first / 4) * 2 + int(rng, 1, 3) * 2,
			loss: pick(rng, causes),
			duplicates: int(rng, 1, 2)
		});
	const rounds = simulate(threshold, losses, int(rng, 5, 7));
	return rounds;
}

/** Rounds in the middle of a phase, where the answer can't be argued about. */
function clearRounds(rounds: readonly Round[]): number[] {
	return rounds
		.map((_, index) => index)
		.filter(
			(index) =>
				index > 0 &&
				index < rounds.length - 1 &&
				!rounds[index].loss &&
				(rounds[index].phase === 'fast recovery' ||
					(rounds[index - 1].phase === rounds[index].phase &&
						rounds[index + 1].phase === rounds[index].phase))
		);
}

type Kind = 'graph' | 'next' | 'ideas' | 'fairness' | 'evolution';

export const congestionTrainer: TrainerDefinition<Kind, Figure> = {
	slug: 'congestion-control',
	kinds: {
		graph: 'Read the window graph',
		next: 'Compute the next window',
		ideas: 'Phases and their purpose',
		fairness: 'Share a line fairly',
		evolution: 'Congestion, fairness and QUIC'
	},
	difficulties: {
		easy: 'One loss',
		medium: 'One loss, larger windows',
		hard: 'Two losses, several steps'
	},
	targetSeconds: { graph: 75, next: 35, ideas: 25, fairness: 35, evolution: 25 },
	generators: {
		graph(rng, difficulty) {
			const rounds = randomRounds(rng, difficulty);
			const lossRounds = rounds.flatMap(({ loss }, index) => (loss ? [index] : []));
			const start = rounds.findIndex(({ phase }) => phase !== 'slow start');
			const asked = pick(rng, lossRounds);
			const name =
				lossRounds.length > 1 ? (asked === lossRounds[0] ? 'first loss' : 'second loss') : 'loss';
			const clear = clearRounds(rounds);
			const phaseOptions = [...new Set(clear.map((index) => rounds[index].phase))];
			const wantedPhase = pick(rng, phaseOptions);
			const phaseRound = pick(
				rng,
				clear.filter((index) => rounds[index].phase === wantedPhase)
			);
			const fields: Field[] = [
				{
					id: 'threshold',
					label: 'ssthresh at the beginning',
					german: 'Schwellwert zu Beginn',
					format: wholeNumber,
					answer: String(rounds[0].threshold)
				},
				{
					id: 'round',
					label: `Last round before the window shrinks due to the ${name}`,
					format: wholeNumber,
					answer: String(asked + 1),
					diagnose: (wrong) =>
						wrong === String(asked + 2) ? 'There, the window is already smaller.' : undefined
				},
				{
					id: 'new-threshold',
					label: `ssthresh after the ${name}`,
					german: 'Neuer Schwellwert',
					format: wholeNumber,
					answer: String(rounds[asked + 1].threshold)
				},
				{
					id: 'cause',
					label: `What caused the ${name} to be noticed?`,
					german: 'Auslöser',
					format: choice(causes),
					answer: rounds[asked].loss!
				},
				{
					id: 'phase',
					label: `Phase in round ${phaseRound + 1}`,
					format: phaseFormat,
					answer: rounds[phaseRound].phase
				}
			];
			return {
				question:
					'The graph shows the congestion window (Überlastfenster) of TCP Reno in every round, in segments. Point at a round to read its value.',
				figure: { rounds, solved: false },
				fields,
				solution: { rounds, solved: true },
				explanation: [
					`In slow start, the window doubles every round. From round ${start + 1} on, it grows by 1, so ssthresh is ${rounds[0].threshold}.`,
					...lossRounds.map((index) => {
						const { window, loss } = rounds[index];
						const after = rounds[index + 1];
						return `After round ${index + 1}, the window drops from ${window} to ${after.window}${
							loss === 'timeout'
								? ', so there was a timeout'
								: `, which is half plus 3, so there were three duplicate ACKs`
						}. The new ssthresh is ${window} / 2 = ${after.threshold}.`;
					}),
					`Round ${phaseRound + 1} belongs to ${rounds[phaseRound].phase}.`
				]
			};
		},

		next(rng, difficulty) {
			const variant = difficulty === 'easy' ? 'Reno' : pick(rng, ['Reno', 'Tahoe'] as const);
			const slow = rng() < 0.4;
			const threshold = int(rng, 6, 22) * 2;
			const initial: State = slow
				? {
						window: pick(
							rng,
							[2, 4, 8].filter((size) => size < threshold)
						),
						threshold,
						phase: 'slow start'
					}
				: { window: threshold + int(rng, 1, 8) * 2, threshold, phase: 'congestion avoidance' };
			const event = pick(rng, [...causes, 'none'] as const);
			const steps: string[] = [];
			let state = initial;
			const describe = { timeout: 'a timeout', 'three duplicate ACKs': 'three duplicate ACKs' };
			if (event === 'none') {
				state = grow(state);
				steps.push(
					slow
						? `Slow start doubles the window, but not beyond ssthresh: min(2 · ${initial.window}, ${threshold}) = ${state.window}.`
						: `Congestion avoidance adds one segment per round: ${initial.window} + 1 = ${state.window}.`,
					'Without a loss, ssthresh stays the same.'
				);
			} else {
				state = lose(state, event, variant);
				steps.push(
					`Every loss sets ssthresh to half of the window: ${initial.window} / 2 = ${state.threshold}.`,
					state.phase === 'fast recovery'
						? `Reno continues with ssthresh + 3 = ${state.window} in fast recovery.`
						: event === 'timeout'
							? 'After a timeout, the window starts from 1 again, in slow start.'
							: 'Tahoe treats three duplicate ACKs like a timeout: the window starts from 1 again.'
				);
			}
			// On hard, one more round follows.
			const more = difficulty === 'hard';
			if (more) {
				const before = state;
				state = grow(state);
				steps.push(
					before.phase === 'fast recovery'
						? `The new ACK ends fast recovery, and the window is set to ssthresh = ${state.window}.`
						: before.phase === 'slow start'
							? `In the next round, slow start doubles it, up to ssthresh: ${state.window}.`
							: `In the next round, it grows by 1 to ${state.window}.`
				);
			}
			const happening =
				event === 'none'
					? 'All segments of a round are acknowledged'
					: `Now, ${describe[event]} occur${event === 'timeout' ? 's' : ''}`;
			return {
				question: `TCP ${variant} is in ${initial.phase}. ${happening}${more ? ', and afterwards everything sent in the following round is acknowledged, too' : ''}. What are the new values in segments?`,
				given: [`cwnd = ${initial.window}`, `ssthresh = ${threshold}`],
				fields: [
					{
						id: 'window',
						label: 'cwnd',
						german: 'Überlastfenster',
						format: wholeNumber,
						answer: String(state.window)
					},
					{
						id: 'threshold',
						label: 'ssthresh',
						german: 'Schwellwert',
						format: wholeNumber,
						answer: String(state.threshold),
						diagnose: (wrong) =>
							event !== 'none' && wrong === String(threshold / 2)
								? 'It is half of the window, not half of the old ssthresh.'
								: undefined
					},
					{ id: 'phase', label: 'Phase', format: phaseFormat, answer: state.phase }
				],
				explanation: [...steps, `The sender is now in ${state.phase}.`]
			};
		},

		fairness: fairShare,

		...quizGenerators<'ideas' | 'evolution'>({
			evolution,
			ideas: {
				easy: [
					{
						text: 'How does the congestion window grow during slow start?',
						answer: 'It doubles every round trip',
						wrong: [
							'It grows by one segment per round trip',
							'It stays constant until a loss',
							'It triples with every duplicate ACK'
						],
						why: 'Every ACK adds one segment. Slow start is only slow at the very beginning, as it starts from a tiny window.'
					},
					{
						text: 'How does the congestion window grow during congestion avoidance (Überlastvermeidung)?',
						answer: 'By one segment per round trip',
						wrong: [
							'By one segment per ACK',
							'It doubles every round trip',
							'It does not grow anymore'
						],
						why: 'The sender is close to the limit of the network and now probes carefully for more bandwidth.'
					},
					{
						text: 'Which events tell a TCP sender that the network may be overloaded (Überlast)?',
						correct: ['A timeout', 'Three duplicate ACKs'],
						wrong: ['An ACK for new data', 'A receive window of 0', 'A segment with the FIN flag'],
						why: 'Both hint at lost segments, usually because of full queues in routers. A receive window of 0 only protects the receiver: that is flow control (Flusskontrolle).'
					},
					{
						text: 'When does slow start end without any loss?',
						answer: 'When the window reaches ssthresh',
						wrong: [
							'After ten round trips',
							'When the first ACK arrives',
							'When the receiver asks for it'
						],
						why: 'ssthresh stands for slow start threshold. From there on, congestion avoidance takes over.'
					}
				],
				medium: [
					{
						text: 'Why does Reno react less strongly to three duplicate ACKs than to a timeout?',
						answer: 'Duplicate ACKs show that later segments still arrive',
						wrong: [
							'Duplicate ACKs are sent by routers, not by the receiver',
							'Duplicate ACKs mean that nothing was lost at all',
							'A timeout always means that the receiver crashed'
						],
						why: 'Only a single segment seems to be missing. With a timeout, nothing gets through at all, which points to heavy congestion.'
					},
					{
						text: 'What do TCP Tahoe and TCP Reno have in common?',
						correct: [
							'Slow start up to ssthresh',
							'Congestion avoidance above ssthresh',
							'A window of 1 after a timeout'
						],
						wrong: [
							'Fast recovery after three duplicate ACKs',
							'A fixed ssthresh during the whole connection'
						],
						why: 'They only differ in how they react to three duplicate ACKs: Tahoe starts from 1 again, Reno continues with fast recovery.'
					},
					{
						text: 'During fast recovery in Reno, another duplicate ACK arrives. What happens to the window?',
						answer: 'It grows by one segment',
						wrong: ['It is halved again', 'It is set to ssthresh', 'It drops to one segment'],
						why: 'Every duplicate means that another segment has left the network, so a new one may be sent.'
					},
					{
						text: 'What ends fast recovery in Reno if everything goes well?',
						answer: 'An ACK for new data',
						wrong: [
							'The next duplicate ACK',
							'A fixed number of rounds',
							'A window equal to ssthresh'
						],
						why: 'It confirms that the missing segment arrived. The window is set to ssthresh, and congestion avoidance goes on.'
					}
				],
				hard: [
					{
						text: 'How much data may a sender have on the way without an ACK?',
						answer: 'The minimum of congestion window and receive window',
						wrong: [
							'The sum of congestion window and receive window',
							'Always exactly the congestion window',
							'The maximum of congestion window and ssthresh'
						],
						why: 'Neither the network nor the receiver may be overloaded, so the smaller limit counts.'
					},
					{
						text: 'What happens in TCP Reno as a direct consequence of three duplicate ACKs?',
						correct: [
							'The missing segment is sent again',
							'ssthresh is set to half of the window',
							'Fast recovery begins'
						],
						wrong: [
							'The window drops to 1',
							'The sender waits for the timeout',
							'Slow start begins'
						],
						why: 'Later segments still arrive, so a moderate reaction is enough. Dropping to 1 and slow start are the reaction to a timeout.'
					},
					(rng) => {
						const mss = pick(rng, [1000, 1200, 1400]);
						const window = int(rng, 6, 15);
						const rtt = pick(rng, [20, 50, 100]);
						const rate = (mss * window * 8) / rtt;
						return {
							text: `The congestion window is ${window} segments of ${mss} bytes, and the RTT is ${rtt} ms. Which rate does the sender reach at most?`,
							answer: `${rate} kbit/s`,
							wrong: [`${rate / 8} kbit/s`, `${rate * 2} kbit/s`, `${rate / 2} kbit/s`],
							why: `One window per round trip: ${window} · ${mss} bytes · 8 bits / ${rtt} ms = ${rate} bits per millisecond, which is kbit/s.`
						};
					},
					{
						text: 'A window is at 1 and ssthresh at 9. How large is the window after four round trips without loss?',
						answer: '9',
						wrong: ['16', '5', '10'],
						why: 'It grows as 1, 2, 4, 8. The next doubling would exceed ssthresh, so it stops at 9.'
					}
				]
			}
		})
	}
};
