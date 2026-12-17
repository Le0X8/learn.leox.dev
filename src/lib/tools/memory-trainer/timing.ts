/** Timing rules of an asynchronous RAM for writing. All times in nanoseconds. */

export interface Limits {
	/** From one change of the address to the next one, at least. */
	cycle: number;
	/** Length of the write pulse, at least. */
	pulse: number;
	/** The data doesn't change before the write pulse, at least. */
	setup: number;
	/** From the change of the address to that of the data, at most. */
	late: number;
}

export interface Access {
	address: number;
	data: number;
	falls: number;
	rises: number;
	nextAddress: number;
}

/** What the rules are about, measured in an access. */
export const measure = ({ address, data, falls, rises, nextAddress }: Access): Limits => ({
	cycle: nextAddress - address,
	pulse: rises - falls,
	setup: falls - data,
	late: data - address
});

export function violations(access: Access, limits: Limits): (keyof Limits)[] {
	const measured = measure(access);
	return (['cycle', 'pulse', 'setup', 'late'] as const).filter((rule) =>
		rule === 'late' ? measured.late > limits.late : measured[rule] < limits[rule]
	);
}
