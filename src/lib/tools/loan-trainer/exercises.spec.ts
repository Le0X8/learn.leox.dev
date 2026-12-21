import { expect, it } from 'vitest';
import type { NumberField } from '#lib/finance/numbers.js';
import { levels } from '#lib/trainer/exercise.js';
import { samples } from '#lib/trainer/testing.js';
import { loanTrainer } from './exercises';

it.each(levels)('has consistent plans with gaps on %s', (level) => {
	for (const { tables } of samples(loanTrainer, 'gaps', level)) {
		const rows = tables![0].rows.map((row) =>
			row.map((cell) =>
				typeof cell === 'string' ? Number(cell.replaceAll(',', '')) : (cell as NumberField).value
			)
		);
		rows.forEach(([, start, rate, interest, principal, payment], index) => {
			expect(interest).toBeCloseTo((start * rate) / 100);
			expect(payment).toBeCloseTo(interest + principal);
			if (index) expect(start).toBeCloseTo(rows[index - 1][1] - rows[index - 1][4]);
		});
		if (level === 'hard') expect(rows[2][4]).toBeCloseTo(rows[2][1]);
	}
});
