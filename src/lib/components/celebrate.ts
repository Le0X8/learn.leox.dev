import { toast } from 'svelte-sonner';
import type { Reward } from '#lib/daily.svelte.js';
import Celebration from './Celebration.svelte';

/** One message for everything that an exercise earned, at the top, away from the buttons. */
export function celebrate(rewards: Reward[]) {
	if (!rewards.length) return;
	toast.custom(Celebration, {
		componentProps: { rewards },
		position: 'top-center',
		duration: 6000
	});
}
