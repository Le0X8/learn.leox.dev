/** Growth of capacity if depreciation is invested in new machines at once (Lohmann-Ruchti-Effekt). */

export interface MachineYear {
	year: number;
	/** Machines in use during the year. */
	machines: number;
	depreciation: number;
	/** Bought at the end of the year. */
	bought: number;
	/** Machines whose time of use ends with the year. */
	retired: number;
	/** Money left over. */
	rest: number;
}

export function simulateMachines(
	start: number,
	price: number,
	life: number,
	years: number
): MachineYear[] {
	const purchases = new Map([[0, start]]);
	let machines = start;
	let rest = 0;
	return Array.from({ length: years }, (_, index) => {
		const year = index + 1;
		const depreciation = (machines * price) / life;
		const money = rest + depreciation;
		const bought = Math.floor(money / price + 1e-9);
		rest = money - bought * price;
		const retired = purchases.get(year - life) ?? 0;
		const row = { year, machines, depreciation, bought, retired, rest };
		purchases.set(year, bought);
		machines += bought - retired;
		return row;
	});
}
