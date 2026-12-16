import CompassIcon from '@lucide/svelte/icons/compass';
import CrosshairIcon from '@lucide/svelte/icons/crosshair';
import DoorOpenIcon from '@lucide/svelte/icons/door-open';
import DumbbellIcon from '@lucide/svelte/icons/dumbbell';
import FlameIcon from '@lucide/svelte/icons/flame';
import GemIcon from '@lucide/svelte/icons/gem';
import LayersIcon from '@lucide/svelte/icons/layers';
import LifeBuoyIcon from '@lucide/svelte/icons/life-buoy';
import ListChecksIcon from '@lucide/svelte/icons/list-checks';
import MoonIcon from '@lucide/svelte/icons/moon';
import MountainIcon from '@lucide/svelte/icons/mountain';
import RocketIcon from '@lucide/svelte/icons/rocket';
import ScrollTextIcon from '@lucide/svelte/icons/scroll-text';
import ShapesIcon from '@lucide/svelte/icons/shapes';
import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
import SparklesIcon from '@lucide/svelte/icons/sparkles';
import SunriseIcon from '@lucide/svelte/icons/sunrise';
import TargetIcon from '@lucide/svelte/icons/target';
import ThumbsUpIcon from '@lucide/svelte/icons/thumbs-up';
import WrenchIcon from '@lucide/svelte/icons/wrench';
import ZapIcon from '@lucide/svelte/icons/zap';
import ToolCaseIcon from '@lucide/svelte/icons/briefcase';

export const achievementIcons = {
	mastered: GemIcon,
	solid: ThumbsUpIcon,
	hard: MountainIcon,
	explored: CompassIcon,
	tools: ToolCaseIcon,
	layers: LayersIcon,
	row: CrosshairIcon,
	flawless: ShieldCheckIcon,
	quick: ZapIcon,
	fixed: WrenchIcon,
	rescued: LifeBuoyIcon,
	streak: FlameIcon,
	goals: TargetIcon,
	quests: ScrollTextIcon,
	boards: ListChecksIcon,
	exercises: DumbbellIcon,
	bestDay: RocketIcon,
	earlyBird: SunriseIcon,
	nightOwl: MoonIcon,
	perfectDay: SparklesIcon,
	allRounder: ShapesIcon,
	welcomeBack: DoorOpenIcon
};

/** Colors of the levels. White is readable on none of the light ones, so icons are dark there. */
export const medalColors = {
	bronze: 'bg-bronze text-white',
	silver: 'bg-silver text-zinc-950',
	gold: 'bg-gold text-zinc-950',
	platinum: 'bg-platinum text-zinc-950',
	diamond: 'bg-diamond text-white'
};
