export const toBits = (value: number, width: number) => value.toString(2).padStart(width, '0');

/** One row per bit of the multiplier, the lowest one first. Already shifted. */
export const partialProducts = (multiplicand: number, multiplier: number, width: number) =>
	Array.from({ length: width }, (_, index) =>
		(multiplier >> index) & 1 ? multiplicand * 2 ** index : 0
	);

export interface Step {
	/** Lowest bit of the multiplier, which decides whether to add. */
	lowest: number;
	/** Registers after the step. */
	product: number;
	multiplicand: number;
	multiplier: number;
}

/** Add and shift, one step per bit of the multiplier. */
export function addShift(multiplicand: number, multiplier: number, width: number): Step[] {
	const steps: Step[] = [];
	let product = 0;
	for (let index = 0; index < width; index++) {
		const lowest = multiplier & 1;
		if (lowest) product += multiplicand;
		multiplicand *= 2;
		multiplier >>= 1;
		steps.push({ lowest, product, multiplicand, multiplier });
	}
	return steps;
}
