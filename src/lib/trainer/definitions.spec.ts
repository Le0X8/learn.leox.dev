import { describe, expect, it } from 'vitest';
import { tools } from '#lib/catalog/index.js';
import { cMemoryQuiz } from '#lib/tools/c-memory/exercises.js';
import { checksumTrainer } from '#lib/tools/checksum-trainer/exercises.js';
import { cidrTrainer } from '#lib/tools/cidr-trainer/exercises.js';
import { congestionTrainer } from '#lib/tools/congestion-control/exercises.js';
import { distanceVectorTrainer } from '#lib/tools/distance-vector/exercises.js';
import { dnsTrainer } from '#lib/tools/dns-resolution/exercises.js';
import { encryptionQuiz } from '#lib/tools/encryption-quiz/exercises.js';
import { fragmentationTrainer } from '#lib/tools/fragmentation/exercises.js';
import { hammingTrainer } from '#lib/tools/hamming-trainer/exercises.js';
import { httpQuiz } from '#lib/tools/http-quiz/exercises.js';
import { ipServicesQuiz } from '#lib/tools/ip-services/exercises.js';
import { latencyTrainer } from '#lib/tools/latency-trainer/exercises.js';
import { networkBasics } from '#lib/tools/network-basics/exercises.js';
import { portTrainer } from '#lib/tools/port-trainer/exercises.js';
import { reliableTransferQuiz } from '#lib/tools/reliable-transfer/exercises.js';
import { shortestPathTrainer } from '#lib/tools/shortest-paths/exercises.js';
import { socketQuiz } from '#lib/tools/socket-quiz/exercises.js';
import { tcpTrainer } from '#lib/tools/tcp-trainer/exercises.js';
import { networkServicesQuiz } from '#lib/tools/network-services/exercises.js';
import { internetStructureQuiz } from '#lib/tools/internet-structure/exercises.js';
import { appProtocolsQuiz } from '#lib/tools/app-protocols/exercises.js';
import { slidingWindowTrainer } from '#lib/tools/sliding-window/exercises.js';
import { tcpConnectionTrainer } from '#lib/tools/tcp-connection/exercises.js';
import { routerTrainer } from '#lib/tools/router-trainer/exercises.js';
import { internetRoutingQuiz } from '#lib/tools/internet-routing/exercises.js';
import { errorDetectionTrainer } from '#lib/tools/error-detection/exercises.js';
import { linkLayerQuiz } from '#lib/tools/link-layer-quiz/exercises.js';
import { vhdlQuiz } from '#lib/tools/vhdl-quiz/exercises.js';
import { signalValuesTrainer } from '#lib/tools/signal-values/exercises.js';
import { logicCircuitsTrainer } from '#lib/tools/logic-circuits/exercises.js';
import { addersTrainer } from '#lib/tools/adders/exercises.js';
import { flipFlopsTrainer } from '#lib/tools/flip-flops/exercises.js';
import { stateMachinesTrainer } from '#lib/tools/state-machines/exercises.js';
import { multipliersTrainer } from '#lib/tools/multipliers/exercises.js';
import { memoryTrainer } from '#lib/tools/memory-trainer/exercises.js';
import { check, fieldsOf, levels, targetTime, type TrainerDefinition } from './exercise';
import { samples } from './testing';

/** Add new exercise tools here to get these checks for free. */
const definitions = [
	cidrTrainer,
	tcpTrainer,
	hammingTrainer,
	distanceVectorTrainer,
	dnsTrainer,
	encryptionQuiz,
	socketQuiz,
	networkBasics,
	latencyTrainer,
	httpQuiz,
	portTrainer,
	checksumTrainer,
	reliableTransferQuiz,
	congestionTrainer,
	shortestPathTrainer,
	fragmentationTrainer,
	ipServicesQuiz,
	cMemoryQuiz,
	networkServicesQuiz,
	internetStructureQuiz,
	appProtocolsQuiz,
	slidingWindowTrainer,
	tcpConnectionTrainer,
	routerTrainer,
	internetRoutingQuiz,
	errorDetectionTrainer,
	linkLayerQuiz,
	vhdlQuiz,
	signalValuesTrainer,
	logicCircuitsTrainer,
	addersTrainer,
	flipFlopsTrainer,
	stateMachinesTrainer,
	multipliersTrainer,
	memoryTrainer
] as unknown as TrainerDefinition[];

describe.each(definitions)('$slug', (definition) => {
	const kinds = Object.keys(definition.kinds);

	it('is registered under its slug', () => {
		expect(Object.keys(tools)).toContain(definition.slug);
	});

	it('allows more time on higher difficulties', () => {
		for (const kind of kinds) {
			const [easy, medium, hard] = levels.map((difficulty) =>
				targetTime(definition, { kind, difficulty })
			);
			expect(easy).toBeLessThan(medium);
			expect(medium).toBeLessThan(hard);
		}
	});

	describe.each(kinds)('%s', (kind) => {
		it.each(levels)('%s: answers are accepted and the text is complete', (difficulty) => {
			for (const exercise of samples(definition, kind, difficulty)) {
				const fields = fieldsOf(exercise);
				expect(fields.length).toBeGreaterThan(0);
				expect(new Set(fields.map((field) => field.id)).size).toBe(fields.length);
				for (const field of fields) {
					expect(check(field, field.answer).status).toBe('correct');
					const options = field.format.options ?? [];
					expect(new Set(options).size).toBe(options.length);
				}
				// Both are used as keys when rendering.
				for (const list of [exercise.explanation, exercise.given ?? []])
					expect(new Set(list).size).toBe(list.length);
				expect(JSON.stringify(exercise)).not.toMatch(/NaN|undefined|null|Infinity/);
			}
		});
	});
});

it('asks multiple choice questions in every quiz topic, on every difficulty', () => {
	const missing = definitions.flatMap(({ slug, generators }) =>
		Object.entries(generators).flatMap(([kind, generator]) =>
			levels
				.filter((difficulty) => {
					const count = generator.questions?.[difficulty] ?? 0;
					const controls = Array.from(
						{ length: count },
						(_, index) => fieldsOf(generator(Math.random, difficulty, index))[0].format.control
					);
					return count > 0 && !controls.includes('multiple');
				})
				.map((difficulty) => `${slug} ${kind} ${difficulty}`)
		)
	);
	expect(missing).toEqual([]);
});
