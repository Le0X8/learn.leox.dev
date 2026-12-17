import { parseFights, type BossFight } from './boss';
import { Persisted } from './persisted.svelte';

/** All finished fights, oldest first. */
const stored = new Persisted<BossFight[]>('bosses', parseFights);

export const bosses = {
	get fights(): readonly BossFight[] {
		return stored.current;
	},
	add(fight: BossFight) {
		stored.current = [...stored.current, fight];
	}
};
