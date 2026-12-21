/** Repayment plans (Tilgungspläne). All payments come at the end of a year. */
import { annuityFactor } from '#lib/finance/math.js';

export const loanTypes = [
	'Bullet loan, interest every year',
	'Bullet loan, interest at the end',
	'Equal principal payments',
	'Annuity loan'
] as const;
export type LoanType = (typeof loanTypes)[number];

export const germanTypes: Record<LoanType, string> = {
	'Bullet loan, interest every year': 'endfällig ohne Zinsansammlung',
	'Bullet loan, interest at the end': 'endfällig mit Zinsansammlung',
	'Equal principal payments': 'Ratentilgung',
	'Annuity loan': 'Annuitätentilgung'
};

export interface LoanYear {
	year: number;
	/** Debt at the start of the year. */
	start: number;
	interest: number;
	/** Negative if unpaid interest increases the debt. */
	principal: number;
	/** Interest and principal. */
	payment: number;
	/** Debt at the end of the year. */
	end: number;
}

export function repaymentPlan(
	type: LoanType,
	loan: number,
	rate: number,
	years: number
): LoanYear[] {
	const annuity = loan / annuityFactor(rate, years);
	const plan: LoanYear[] = [];
	let start = loan;
	for (let year = 1; year <= years; year++) {
		const interest = start * rate;
		const isLast = year === years;
		const principal = {
			'Bullet loan, interest every year': isLast ? start : 0,
			'Bullet loan, interest at the end': isLast ? start : -interest,
			'Equal principal payments': loan / years,
			'Annuity loan': annuity - interest
		}[type];
		plan.push({
			year,
			start,
			interest,
			principal,
			payment: interest + principal,
			end: start - principal
		});
		start -= principal;
	}
	return plan;
}

/** Debt after some annuities. */
export const residualDebt = (loan: number, rate: number, payment: number, years: number) =>
	loan * (1 + rate) ** years - (payment * ((1 + rate) ** years - 1)) / rate;
