import type { Component } from 'svelte';
import BotIcon from '@lucide/svelte/icons/bot';
import BugIcon from '@lucide/svelte/icons/bug';
import GhostIcon from '@lucide/svelte/icons/ghost';
import RabbitIcon from '@lucide/svelte/icons/rabbit';
import RatIcon from '@lucide/svelte/icons/rat';
import SkullIcon from '@lucide/svelte/icons/skull';
import SnailIcon from '@lucide/svelte/icons/snail';
import TurtleIcon from '@lucide/svelte/icons/turtle';
import VenetianMaskIcon from '@lucide/svelte/icons/venetian-mask';
import WormIcon from '@lucide/svelte/icons/worm';
import ZapIcon from '@lucide/svelte/icons/zap';
import SquirrelIcon from '@lucide/svelte/icons/squirrel';
import AnchorIcon from '@lucide/svelte/icons/anchor';
import FishIcon from '@lucide/svelte/icons/fish';
import BirdIcon from '@lucide/svelte/icons/bird';
import type { ToolSlug } from './tools';

export interface ToolGroup {
	slug: string;
	/** German term for the topic. */
	title: string;
	/** Symlinks into the tool registry, in display order. */
	tools: ToolSlug[];
	/** Guards the group, see `boss.ts`. */
	boss: { name: string; icon: Component };
}

export interface Course {
	/** Directory name and URL segment. */
	slug: string;
	short: string;
	/** Official (German) module title. */
	title: string;
	titleEn: string;
	/**
	 * Graded by a presentation instead of a written exam: `trainingDays` are reserved for it instead of
	 * two weeks, it is enough if every topic is solid, and there are no mock exams.
	 */
	presentation?: { trainingDays: number };
	/** Thematic subdirectories, in display order. */
	groups: ToolGroup[];
}

/** Always sorted by their short names (the user's request), whatever the order below. */
export const courses: Course[] = (
	[
		{
			slug: 'rvs',
			short: 'RvS',
			title: 'Rechnernetze und verteilte Systeme',
			titleEn: 'Computer Networks and Distributed Systems',
			groups: [
				{
					slug: 'basics',
					title: 'Grundlagen',
					tools: ['network-basics', 'network-services', 'internet-structure', 'latency-trainer'],
					boss: { name: 'The Lag Snail', icon: SnailIcon }
				},
				{
					slug: 'application-layer',
					title: 'Anwendungsschicht',
					tools: ['http-quiz', 'dns-resolution', 'app-protocols'],
					boss: { name: 'The Gateway Ghost', icon: GhostIcon }
				},
				{
					slug: 'transport-layer',
					title: 'Transportschicht',
					tools: [
						'port-trainer',
						'checksum-trainer',
						'reliable-transfer',
						'sliding-window',
						'tcp-connection',
						'tcp-trainer',
						'congestion-control'
					],
					boss: { name: 'The Packet Rat', icon: RatIcon }
				},
				{
					slug: 'network-layer',
					title: 'Vermittlungsschicht',
					tools: [
						'router-trainer',
						'cidr-trainer',
						'fragmentation',
						'shortest-paths',
						'distance-vector',
						'internet-routing',
						'ip-services'
					],
					boss: { name: 'The Loop Worm', icon: WormIcon }
				},
				{
					slug: 'link-layer',
					title: 'Sicherungsschicht',
					tools: ['link-layer-quiz', 'error-detection', 'hamming-trainer'],
					boss: { name: 'The Bit Bug', icon: BugIcon }
				},
				{
					slug: 'security',
					title: 'Netzwerksicherheit',
					tools: ['encryption-quiz'],
					boss: { name: 'The Man in the Middle', icon: VenetianMaskIcon }
				},
				{
					slug: 'programming',
					title: 'Netzwerkprogrammierung',
					tools: ['c-memory', 'socket-quiz'],
					boss: { name: 'The Segfault', icon: SkullIcon }
				}
			]
		},
		{
			slug: 'hapra',
			short: 'HaPra',
			title: 'Hardwarepraktikum',
			titleEn: 'Hardware Lab',
			presentation: { trainingDays: 3 },
			groups: [
				{
					slug: 'vhdl',
					title: 'VHDL und Signale',
					tools: ['vhdl-quiz', 'signal-values'],
					boss: { name: 'The Short Circuit', icon: ZapIcon }
				},
				{
					slug: 'combinational',
					title: 'Schaltnetze',
					tools: ['logic-circuits', 'adders'],
					boss: { name: 'The Ripple-Carry Turtle', icon: TurtleIcon }
				},
				{
					slug: 'sequential',
					title: 'Schaltwerke',
					tools: ['flip-flops', 'state-machines'],
					boss: { name: 'The Runaway Automaton', icon: BotIcon }
				},
				{
					slug: 'arithmetic-and-memory',
					title: 'Multiplizierer und Speicher',
					tools: ['multipliers', 'memory-trainer'],
					boss: { name: 'The Multiplying Rabbit', icon: RabbitIcon }
				}
			]
		},
		{
			slug: 'iuf',
			short: 'IuF',
			title: 'Investition und Finanzierung',
			titleEn: 'Investment and Financing',
			groups: [
				{
					slug: 'financial-mathematics',
					title: 'Finanzmathematik',
					tools: ['interest-trainer', 'annuity-trainer', 'loan-trainer'],
					boss: { name: 'The Hoarding Squirrel', icon: SquirrelIcon }
				},
				{
					slug: 'investment',
					title: 'Investitionsrechnung',
					tools: ['static-investment', 'npv-trainer', 'investment-decisions'],
					boss: { name: 'The Sunk Cost', icon: AnchorIcon }
				},
				{
					slug: 'financing',
					title: 'Finanzierung',
					tools: ['financing-forms', 'stock-trainer', 'capital-increase', 'bond-trainer'],
					boss: { name: 'The Loan Shark', icon: FishIcon }
				},
				{
					slug: 'capital-markets',
					title: 'Kapitalmarkt und Risiko',
					tools: [
						'term-structure',
						'return-statistics',
						'risk-decisions',
						'portfolio-trainer',
						'behavioral-finance'
					],
					boss: { name: 'The Black Swan', icon: BirdIcon }
				}
			]
		}
	] satisfies Course[]
).sort((a, b) => a.short.localeCompare(b.short, 'en', { sensitivity: 'base' }));
