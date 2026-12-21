import { checkDefinitions } from './check-definitions';
import { cidrTrainer } from '#lib/tools/cidr-trainer/exercises.js';
import { tcpTrainer } from '#lib/tools/tcp-trainer/exercises.js';
import { hammingTrainer } from '#lib/tools/hamming-trainer/exercises.js';
import { distanceVectorTrainer } from '#lib/tools/distance-vector/exercises.js';
import { dnsTrainer } from '#lib/tools/dns-resolution/exercises.js';
import { encryptionQuiz } from '#lib/tools/encryption-quiz/exercises.js';
import { socketQuiz } from '#lib/tools/socket-quiz/exercises.js';
import { networkBasics } from '#lib/tools/network-basics/exercises.js';
import { latencyTrainer } from '#lib/tools/latency-trainer/exercises.js';
import { httpQuiz } from '#lib/tools/http-quiz/exercises.js';
import { portTrainer } from '#lib/tools/port-trainer/exercises.js';
import { checksumTrainer } from '#lib/tools/checksum-trainer/exercises.js';
import { reliableTransferQuiz } from '#lib/tools/reliable-transfer/exercises.js';
import { congestionTrainer } from '#lib/tools/congestion-control/exercises.js';
import { shortestPathTrainer } from '#lib/tools/shortest-paths/exercises.js';
import { fragmentationTrainer } from '#lib/tools/fragmentation/exercises.js';
import { ipServicesQuiz } from '#lib/tools/ip-services/exercises.js';
import { cMemoryQuiz } from '#lib/tools/c-memory/exercises.js';
import { networkServicesQuiz } from '#lib/tools/network-services/exercises.js';
import { internetStructureQuiz } from '#lib/tools/internet-structure/exercises.js';
import { appProtocolsQuiz } from '#lib/tools/app-protocols/exercises.js';
import { slidingWindowTrainer } from '#lib/tools/sliding-window/exercises.js';
import { tcpConnectionTrainer } from '#lib/tools/tcp-connection/exercises.js';
import { routerTrainer } from '#lib/tools/router-trainer/exercises.js';
import { internetRoutingQuiz } from '#lib/tools/internet-routing/exercises.js';
import { errorDetectionTrainer } from '#lib/tools/error-detection/exercises.js';
import { linkLayerQuiz } from '#lib/tools/link-layer-quiz/exercises.js';

/** Add new exercise tools of this course here to get the checks for free. */
checkDefinitions([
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
	linkLayerQuiz
]);
