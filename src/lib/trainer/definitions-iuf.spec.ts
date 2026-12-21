import { checkDefinitions } from './check-definitions';
import { interestTrainer } from '#lib/tools/interest-trainer/exercises.js';
import { annuityTrainer } from '#lib/tools/annuity-trainer/exercises.js';
import { loanTrainer } from '#lib/tools/loan-trainer/exercises.js';
import { staticInvestmentTrainer } from '#lib/tools/static-investment/exercises.js';
import { npvTrainer } from '#lib/tools/npv-trainer/exercises.js';
import { investmentDecisionsTrainer } from '#lib/tools/investment-decisions/exercises.js';
import { financingFormsTrainer } from '#lib/tools/financing-forms/exercises.js';

/** Add new exercise tools of this course here to get the checks for free. */
checkDefinitions([
	interestTrainer,
	annuityTrainer,
	loanTrainer,
	staticInvestmentTrainer,
	npvTrainer,
	investmentDecisionsTrainer,
	financingFormsTrainer
]);
