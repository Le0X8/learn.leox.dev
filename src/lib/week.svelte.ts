import { Persisted } from './persisted.svelte';
import { parsePromotions, type Promotion } from './week';

interface Stored {
	promotions: Promotion[];
	/** Monday of the last week whose review was opened. */
	seen: number;
}

const stored = new Persisted<Stored>('weeks', (value) => {
	const { promotions, seen } = (value ?? {}) as Partial<Record<keyof Stored, unknown>>;
	return {
		promotions: parsePromotions(promotions),
		seen: Number.isSafeInteger(seen) ? (seen as number) : 0
	};
});

/** Monday of the week whose details should be shown. Not saved. */
let opened = $state<number>();

export const weeks = {
	get opened(): number | undefined {
		return opened;
	},
	set opened(monday: number | undefined) {
		opened = monday;
	},
	get promotions(): readonly Promotion[] {
		return stored.current.promotions;
	},
	get seen(): number {
		return stored.current.seen;
	},
	promote(promotion: Promotion) {
		stored.current = { ...stored.current, promotions: [...this.promotions, promotion] };
	},
	see(monday: number) {
		if (this.seen !== monday) stored.current = { ...stored.current, seen: monday };
	}
};
