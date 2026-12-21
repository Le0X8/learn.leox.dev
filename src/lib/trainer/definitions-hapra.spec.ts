import { checkDefinitions } from './check-definitions';
import { vhdlQuiz } from '#lib/tools/vhdl-quiz/exercises.js';
import { signalValuesTrainer } from '#lib/tools/signal-values/exercises.js';
import { logicCircuitsTrainer } from '#lib/tools/logic-circuits/exercises.js';
import { addersTrainer } from '#lib/tools/adders/exercises.js';
import { flipFlopsTrainer } from '#lib/tools/flip-flops/exercises.js';
import { stateMachinesTrainer } from '#lib/tools/state-machines/exercises.js';
import { multipliersTrainer } from '#lib/tools/multipliers/exercises.js';
import { memoryTrainer } from '#lib/tools/memory-trainer/exercises.js';

/** Add new exercise tools of this course here to get the checks for free. */
checkDefinitions([
	vhdlQuiz,
	signalValuesTrainer,
	logicCircuitsTrainer,
	addersTrainer,
	flipFlopsTrainer,
	stateMachinesTrainer,
	multipliersTrainer,
	memoryTrainer
]);
