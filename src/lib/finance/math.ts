/** Financial mathematics behind the tools of IuF. Rates are fractions, 5% is 0.05. */

/** Present value of `periods` payments of 1, the first one in a period (Rentenbarwertfaktor, RBF). */
export const annuityFactor = (rate: number, periods: number) =>
	rate === 0 ? periods : (1 - (1 + rate) ** -periods) / rate;

/** Value of the same payments at the time of the last one (Rentenendwertfaktor, REF). */
export const savingsFactor = (rate: number, periods: number) =>
	annuityFactor(rate, periods) * (1 + rate) ** periods;

/** Value in t = 0. The first cash flow is the one in t = 0. */
export const netPresentValue = (rate: number, flows: readonly number[]) =>
	flows.reduce((total, flow, t) => total + flow / (1 + rate) ** t, 0);

/** Running totals. */
export function cumulate(values: readonly number[]): number[] {
	let total = 0;
	return values.map((value) => (total += value));
}

/** Zero of a function that changes its sign between the limits. */
export function findZero(f: (x: number) => number, low: number, high: number): number {
	const rising = f(low) < 0;
	for (let step = 0; step < 200; step++) {
		const middle = (low + high) / 2;
		if (f(middle) < 0 === rising) low = middle;
		else high = middle;
	}
	return (low + high) / 2;
}

/** Internal rate of return of cash flows that change their sign once. */
export const internalRate = (flows: readonly number[]) =>
	findZero((rate) => netPresentValue(rate, flows), -0.9, 10);

/** Positive solution of q² = a·q + b. */
export const positiveRoot = (a: number, b: number) => a / 2 + Math.sqrt((a / 2) ** 2 + b);

export function signChanges(values: readonly number[]): number {
	const signs = values.filter((value) => value !== 0).map(Math.sign);
	return signs.filter((sign, index) => index > 0 && sign !== signs[index - 1]).length;
}

/** Macaulay duration of payments in t = 1, 2, … */
export function duration(rate: number, payments: readonly number[]): number {
	const values = payments.map((payment, index) => payment / (1 + rate) ** (index + 1));
	const price = values.reduce((total, value) => total + value, 0);
	return values.reduce((total, value, index) => total + (index + 1) * value, 0) / price;
}

/** Payments of a bond with yearly coupons in t = 1, 2, … */
export const bondPayments = (nominal: number, coupon: number, years: number) =>
	Array.from(
		{ length: years },
		(_, index) => nominal * coupon + (index === years - 1 ? nominal : 0)
	);

export const bondPrice = (rate: number, payments: readonly number[]) =>
	netPresentValue(rate, [0, ...payments]);

export interface CalendarDay {
	day: number;
	/** 1 to 12 */
	month: number;
	year: number;
}

export const yearLength = (year: number) =>
	(year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;

const dayNumber = ({ day, month, year }: CalendarDay) => Date.UTC(year, month - 1, day) / 864e5;

/** Actual days: the first one doesn't count, the last one does. */
export const actualDays = (from: CalendarDay, to: CalendarDay) => dayNumber(to) - dayNumber(from);

/** Every month has 30 days, so the 31st counts as the 30th. */
export const days30 = (from: CalendarDay, to: CalendarDay) =>
	360 * (to.year - from.year) +
	30 * (to.month - from.month) +
	Math.min(to.day, 30) -
	Math.min(from.day, 30);

/** Years between two days with act/act: the days of each year over the length of that year. */
export function actualYears(from: CalendarDay, to: CalendarDay): number {
	if (from.year === to.year) return actualDays(from, to) / yearLength(from.year);
	const newYear = (year: number) => ({ day: 31, month: 12, year });
	return (
		actualDays(from, newYear(from.year)) / yearLength(from.year) +
		(to.year - from.year - 1) +
		actualDays(newYear(to.year - 1), to) / yearLength(to.year)
	);
}

export const formatDay = ({ day, month, year }: CalendarDay) =>
	`${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;

/** Probability-weighted mean. */
export const expected = (values: readonly number[], chances: readonly number[]) =>
	values.reduce((total, value, index) => total + value * chances[index], 0);

export function covariance(
	a: readonly number[],
	b: readonly number[],
	chances: readonly number[]
): number {
	const [meanA, meanB] = [expected(a, chances), expected(b, chances)];
	return expected(
		a.map((value, index) => (value - meanA) * (b[index] - meanB)),
		chances
	);
}
