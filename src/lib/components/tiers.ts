import CircleQuestionMarkIcon from '@lucide/svelte/icons/circle-question-mark';
import GemIcon from '@lucide/svelte/icons/gem';
import PersonRunningIcon from '@lucide/svelte/icons/person-running';
import ThumbsUpIcon from '@lucide/svelte/icons/thumbs-up';

/** How the tiers are shown, best first. The stronger the teal, the better. */
export const tierStyles = {
	mastered: {
		label: 'Mastered',
		Icon: GemIcon,
		fill: 'bg-primary',
		color: 'text-primary',
		title: 'All questions answered without a mistake on 3 different days'
	},
	solid: {
		label: 'Solid',
		Icon: ThumbsUpIcon,
		fill: 'bg-primary/65',
		color: 'text-primary/80',
		title: 'Every question answered correctly 3 times'
	},
	progress: {
		label: 'In progress',
		Icon: PersonRunningIcon,
		fill: 'bg-primary/35',
		color: 'text-primary/60',
		title: 'Started, but not solid yet or not anymore'
	},
	new: {
		label: 'Not started',
		Icon: CircleQuestionMarkIcon,
		fill: 'bg-border',
		color: 'text-muted-foreground',
		title: 'Never tried, or not for a long time'
	}
};
