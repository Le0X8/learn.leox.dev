import { checkDefinitions } from './check-definitions';
import { stockTrainer } from '#lib/tools/stock-trainer/exercises.js';
import { capitalIncreaseTrainer } from '#lib/tools/capital-increase/exercises.js';
import { bondTrainer } from '#lib/tools/bond-trainer/exercises.js';
import { termStructureTrainer } from '#lib/tools/term-structure/exercises.js';
import { returnStatisticsTrainer } from '#lib/tools/return-statistics/exercises.js';
import { riskDecisionsTrainer } from '#lib/tools/risk-decisions/exercises.js';
import { portfolioTrainer } from '#lib/tools/portfolio-trainer/exercises.js';
import { behavioralFinanceQuiz } from '#lib/tools/behavioral-finance/exercises.js';

/** Add new exercise tools of this course here to get the checks for free. */
checkDefinitions([
	stockTrainer,
	capitalIncreaseTrainer,
	bondTrainer,
	termStructureTrainer,
	returnStatisticsTrainer,
	riskDecisionsTrainer,
	portfolioTrainer,
	behavioralFinanceQuiz
]);
