/** Standard tax model (Standardmodell): taxes on the profit after depreciation, and on interest. */

export interface TaxedYear {
	/** Payment before taxes. */
	flow: number;
	depreciation: number;
	/** Profit after losses of earlier years. */
	taxable: number;
	tax: number;
	/** Payment after taxes. */
	net: number;
}

/**
 * Straight-line depreciation over all years. What happens to losses: `refund` pays back taxes at once,
 * `carry` reduces the profit of later years (Verlustvortrag).
 */
export function taxedYears(
	price: number,
	flows: readonly number[],
	tax: number,
	losses: 'refund' | 'carry' = 'refund'
): TaxedYear[] {
	const depreciation = price / flows.length;
	let carried = 0;
	return flows.map((flow) => {
		const profit = flow - depreciation;
		let taxable = profit;
		if (losses === 'carry') {
			taxable = Math.max(0, profit - carried);
			carried = Math.max(0, carried - profit);
		}
		return { flow, depreciation, taxable, tax: taxable * tax, net: flow - taxable * tax };
	});
}
