import DiamondIcon from '@lucide/svelte/icons/diamond';
import CameraIcon from '@lucide/svelte/icons/camera';
import BellIcon from '@lucide/svelte/icons/bell-ring';
import ClockIcon from '@lucide/svelte/icons/clock';
import PartyPopperIcon from '@lucide/svelte/icons/party-popper';
import HandIcon from '@lucide/svelte/icons/hand';
import AnchorIcon from '@lucide/svelte/icons/anchor';
import DiscIcon from '@lucide/svelte/icons/disc-3';
import SunIcon from '@lucide/svelte/icons/sun';
import BirdIcon from '@lucide/svelte/icons/bird';
import CpuIcon from '@lucide/svelte/icons/cpu';
import ServerIcon from '@lucide/svelte/icons/server';
import RazorIcon from '@lucide/svelte/icons/pocket-knife';
import FlagIcon from '@lucide/svelte/icons/flag';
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

import SwordsIcon from '@lucide/svelte/icons/swords';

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
	welcomeBack: DoorOpenIcon,
	runs: FlagIcon,
	sharpRuns: RazorIcon,
	fullDays: ServerIcon,
	overclocked: CpuIcon,
	bosses: SwordsIcon,
	phoenix: BirdIcon,
	sundayShift: SunIcon,
	brokenRecord: DiscIcon,
	ironNerves: AnchorIcon,
	reflex: HandIcon,
	newYear: PartyPopperIcon,
	roundTheClock: ClockIcon,
	buzzerBeater: BellIcon,
	photoFinish: CameraIcon,
	unbreakable: DiamondIcon
};

/** Colors of the levels. White is readable on none of the light ones, so icons are dark there. */
export const medalColors = {
	bronze: 'bg-bronze text-white',
	silver: 'bg-silver text-zinc-950',
	gold: 'bg-gold text-zinc-950',
	platinum: 'bg-platinum text-zinc-950',
	diamond: 'bg-diamond text-white'
};
