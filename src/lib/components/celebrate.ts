import { toast } from 'svelte-sonner';
import type { Achievement } from '#lib/daily.svelte.js';
import Celebration from './Celebration.svelte';

/** One message for everything that an exercise achieved, at the top, away from the buttons. */
export function celebrate(achievements: Achievement[]) {
	if (!achievements.length) return;
	toast.custom(Celebration, {
		componentProps: { achievements },
		position: 'top-center',
		duration: 6000
	});
}
