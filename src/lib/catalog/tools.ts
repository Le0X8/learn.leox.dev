import AppWindowIcon from '@lucide/svelte/icons/app-window';
import ArrowLeftRightIcon from '@lucide/svelte/icons/arrow-left-right';
import BinaryIcon from '@lucide/svelte/icons/binary';
import BookOpenIcon from '@lucide/svelte/icons/book-open';
import ChartLineIcon from '@lucide/svelte/icons/chart-line';
import CodeXmlIcon from '@lucide/svelte/icons/code-xml';
import GaugeIcon from '@lucide/svelte/icons/gauge';
import GlobeIcon from '@lucide/svelte/icons/globe';
import HousePlugIcon from '@lucide/svelte/icons/house-plug';
import KeyRoundIcon from '@lucide/svelte/icons/key-round';
import MemoryStickIcon from '@lucide/svelte/icons/memory-stick';
import NetworkIcon from '@lucide/svelte/icons/network';
import RouteIcon from '@lucide/svelte/icons/route';
import ScissorsIcon from '@lucide/svelte/icons/scissors';
import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
import SigmaIcon from '@lucide/svelte/icons/sigma';
import SplitIcon from '@lucide/svelte/icons/split';
import WaypointsIcon from '@lucide/svelte/icons/waypoints';
import HandshakeIcon from '@lucide/svelte/icons/handshake';
import EarthIcon from '@lucide/svelte/icons/earth';
import MailIcon from '@lucide/svelte/icons/mail';
import GalleryHorizontalIcon from '@lucide/svelte/icons/gallery-horizontal';
import CableIcon from '@lucide/svelte/icons/cable';
import RouterIcon from '@lucide/svelte/icons/router';
import MapIcon from '@lucide/svelte/icons/map';
import ScanSearchIcon from '@lucide/svelte/icons/scan-search';
import LinkIcon from '@lucide/svelte/icons/link';
import BracesIcon from '@lucide/svelte/icons/braces';
import ActivityIcon from '@lucide/svelte/icons/activity';
import CircuitBoardIcon from '@lucide/svelte/icons/circuit-board';
import PlusIcon from '@lucide/svelte/icons/plus';
import ToggleLeftIcon from '@lucide/svelte/icons/toggle-left';
import WorkflowIcon from '@lucide/svelte/icons/workflow';
import AsteriskIcon from '@lucide/svelte/icons/asterisk';
import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
import PercentIcon from '@lucide/svelte/icons/percent';
import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
import HandCoinsIcon from '@lucide/svelte/icons/hand-coins';
import ScaleIcon from '@lucide/svelte/icons/scale';
import TrendingUpIcon from '@lucide/svelte/icons/trending-up';
import TargetIcon from '@lucide/svelte/icons/target';
import LandmarkIcon from '@lucide/svelte/icons/landmark';
import ChartCandlestickIcon from '@lucide/svelte/icons/chart-candlestick';
import LayersIcon from '@lucide/svelte/icons/layers';
import ScrollTextIcon from '@lucide/svelte/icons/scroll-text';
import ChartSplineIcon from '@lucide/svelte/icons/chart-spline';
import ChartNoAxesCombinedIcon from '@lucide/svelte/icons/chart-no-axes-combined';
import UmbrellaIcon from '@lucide/svelte/icons/umbrella';
import ChartPieIcon from '@lucide/svelte/icons/chart-pie';
import BrainIcon from '@lucide/svelte/icons/brain';
import type { Component } from 'svelte';
import type { PracticeSummary } from '../practice';
import type { TrainerState } from '../trainer/state.svelte';

/** Trainer of a tool that isn't known at build time. */
export type AnyTrainer = TrainerState<string, unknown>;

/** Props every tool component receives from the tool page. */
export interface ToolProps {
	/** The user is optimizing for time: show a timer and record how long exercises take. */
	trackTime: boolean;
}

export interface Tool {
	title: string;
	/** Lucide icon that hints at the topic. */
	icon: Component<{ class?: string }>;
	description: string;
	/** Lazy, so opening one tool never downloads the others. */
	load: () => Promise<{ default: Component<ToolProps> }>;
	/** For exercise tools: lets other pages use their progress without loading the tool. */
	loadProgress?: () => Promise<{ summarize: () => PracticeSummary; trainer: AnyTrainer }>;
}

/**
 * Every tool exists exactly once here, keyed by its URL slug.
 * Courses link to tools by slug ("symlinks", see courses.ts).
 */
export const tools = {
	'cidr-trainer': {
		title: 'CIDR & subnet trainer',
		icon: NetworkIcon,
		description:
			'Endless exercises on prefixes, subnet masks, address ranges, subnetting and aggregation.',
		load: () => import('../tools/cidr-trainer/CidrTrainer.svelte'),
		loadProgress: () => import('../tools/cidr-trainer/progress.svelte')
	},
	'dns-resolution': {
		title: 'DNS resolution',
		icon: GlobeIcon,
		description:
			'Draw the messages of iterative and recursive DNS queries, and learn about records and servers.',
		load: () => import('../tools/dns-resolution/DnsTrainer.svelte'),
		loadProgress: () => import('../tools/dns-resolution/progress.svelte')
	},
	'tcp-trainer': {
		title: 'TCP sequence numbers',
		icon: ArrowLeftRightIcon,
		description:
			'Fill in SEQ and ACK numbers, read recorded connections, split files and follow ACKs.',
		load: () => import('../tools/tcp-trainer/TcpTrainer.svelte'),
		loadProgress: () => import('../tools/tcp-trainer/progress.svelte')
	},
	'distance-vector': {
		title: 'Distance vector routing',
		icon: WaypointsIcon,
		description:
			'Compute the next iteration of the algorithm, use the Bellman-Ford equation and follow changes.',
		load: () => import('../tools/distance-vector/DistanceVectorTrainer.svelte'),
		loadProgress: () => import('../tools/distance-vector/progress.svelte')
	},
	'hamming-trainer': {
		title: 'Hamming code',
		icon: BinaryIcon,
		description: 'Compute parity bits, locate single-bit errors and survive bursts.',
		load: () => import('../tools/hamming-trainer/HammingTrainer.svelte'),
		loadProgress: () => import('../tools/hamming-trainer/progress.svelte')
	},
	'encryption-quiz': {
		title: 'Encryption quiz',
		icon: KeyRoundIcon,
		description:
			'Multiple choice: public and private keys, certificates, session keys and attacks.',
		load: () => import('../tools/encryption-quiz/EncryptionQuiz.svelte'),
		loadProgress: () => import('../tools/encryption-quiz/progress.svelte')
	},
	'socket-quiz': {
		title: 'C sockets quiz',
		icon: CodeXmlIcon,
		description: 'Multiple choice: byte order, message structs, buffers and socket functions in C.',
		load: () => import('../tools/socket-quiz/SocketQuiz.svelte'),
		loadProgress: () => import('../tools/socket-quiz/progress.svelte')
	},
	'network-basics': {
		title: 'Network basics',
		icon: BookOpenIcon,
		description:
			'Transmission errors, layer models, architectures, circuit and packet switching, ports.',
		load: () => import('../tools/network-basics/NetworkBasics.svelte'),
		loadProgress: () => import('../tools/network-basics/progress.svelte')
	},
	'latency-trainer': {
		title: 'Delays & traceroute',
		icon: GaugeIcon,
		description:
			'Calculate delays, throughput and transfer times, estimate distances and read traceroutes.',
		load: () => import('../tools/latency-trainer/LatencyTrainer.svelte'),
		loadProgress: () => import('../tools/latency-trainer/progress.svelte')
	},
	'http-quiz': {
		title: 'HTTP quiz',
		icon: AppWindowIcon,
		description:
			'Multiple choice: versions, status codes, caches and cookies, and reading messages.',
		load: () => import('../tools/http-quiz/HttpQuiz.svelte'),
		loadProgress: () => import('../tools/http-quiz/progress.svelte')
	},
	'port-trainer': {
		title: 'Ports & multiplexing',
		icon: SplitIcon,
		description:
			'Find the addresses and ports of replies, and the sockets that segments are delivered to.',
		load: () => import('../tools/port-trainer/PortTrainer.svelte'),
		loadProgress: () => import('../tools/port-trainer/progress.svelte')
	},
	'checksum-trainer': {
		title: 'Internet checksum',
		icon: SigmaIcon,
		description:
			'Add words in ones’ complement, check received data and find out what is protected.',
		load: () => import('../tools/checksum-trainer/ChecksumTrainer.svelte'),
		loadProgress: () => import('../tools/checksum-trainer/progress.svelte')
	},
	'reliable-transfer': {
		title: 'Reliable transfer quiz',
		icon: ShieldCheckIcon,
		description: 'Multiple choice: rdt 1.0 to 3.0, acknowledgments, sequence numbers and timers.',
		load: () => import('../tools/reliable-transfer/ReliableTransfer.svelte'),
		loadProgress: () => import('../tools/reliable-transfer/progress.svelte')
	},
	'congestion-control': {
		title: 'TCP congestion control',
		icon: ChartLineIcon,
		description:
			'Read window graphs, compute cwnd and ssthresh, share lines fairly and learn about QUIC.',
		load: () => import('../tools/congestion-control/CongestionTrainer.svelte'),
		loadProgress: () => import('../tools/congestion-control/progress.svelte')
	},
	'shortest-paths': {
		title: 'Shortest paths & Dijkstra',
		icon: RouteIcon,
		description: 'Find shortest paths, run Dijkstra’s algorithm and fill in forwarding tables.',
		load: () => import('../tools/shortest-paths/ShortestPathTrainer.svelte'),
		loadProgress: () => import('../tools/shortest-paths/progress.svelte')
	},
	fragmentation: {
		title: 'IPv4 fragmentation',
		icon: ScissorsIcon,
		description: 'Split datagrams for a smaller MTU and put fragments together again.',
		load: () => import('../tools/fragmentation/FragmentationTrainer.svelte'),
		loadProgress: () => import('../tools/fragmentation/progress.svelte')
	},
	'ip-services': {
		title: 'IPv6, DHCP & NAT',
		icon: HousePlugIcon,
		description: 'Write IPv6 addresses, and learn about tunnels, DHCP, NAT, ICMP and IP headers.',
		load: () => import('../tools/ip-services/IpServices.svelte'),
		loadProgress: () => import('../tools/ip-services/progress.svelte')
	},
	'c-memory': {
		title: 'C memory quiz',
		icon: MemoryStickIcon,
		description: 'Multiple choice: pointers, arrays, sizeof and headers in byte buffers.',
		load: () => import('../tools/c-memory/CMemory.svelte'),
		loadProgress: () => import('../tools/c-memory/progress.svelte')
	},
	'network-services': {
		title: 'Services & protocols',
		icon: HandshakeIcon,
		description:
			'Distributed systems, service events, connections, quality of service and data units.',
		load: () => import('../tools/network-services/NetworkServices.svelte'),
		loadProgress: () => import('../tools/network-services/progress.svelte')
	},
	'internet-structure': {
		title: 'Structure of the Internet',
		icon: EarthIcon,
		description: 'Access networks, multiplexing, providers, threats and a bit of history.',
		load: () => import('../tools/internet-structure/InternetStructure.svelte'),
		loadProgress: () => import('../tools/internet-structure/progress.svelte')
	},
	'app-protocols': {
		title: 'E-mail, P2P & streaming',
		icon: MailIcon,
		description: 'What applications need, SMTP and IMAP, BitTorrent, video streaming and CDNs.',
		load: () => import('../tools/app-protocols/AppProtocols.svelte'),
		loadProgress: () => import('../tools/app-protocols/progress.svelte')
	},
	'sliding-window': {
		title: 'Sliding windows',
		icon: GalleryHorizontalIcon,
		description:
			'Follow losses in go-back-N and selective repeat, and find out how busy the line is.',
		load: () => import('../tools/sliding-window/SlidingWindow.svelte'),
		loadProgress: () => import('../tools/sliding-window/progress.svelte')
	},
	'tcp-connection': {
		title: 'TCP connections',
		icon: CableIcon,
		description: 'Handshake, states, RTT estimation, receive window and header fields.',
		load: () => import('../tools/tcp-connection/TcpConnection.svelte'),
		loadProgress: () => import('../tools/tcp-connection/progress.svelte')
	},
	'router-trainer': {
		title: 'Routers & forwarding',
		icon: RouterIcon,
		description: 'Longest prefix matching, flow tables, and what happens inside a router.',
		load: () => import('../tools/router-trainer/RouterTrainer.svelte'),
		loadProgress: () => import('../tools/router-trainer/progress.svelte')
	},
	'internet-routing': {
		title: 'Internet routing & SDN',
		icon: MapIcon,
		description: 'Autonomous systems, RIP, OSPF and BGP, software defined networks and SNMP.',
		load: () => import('../tools/internet-routing/InternetRouting.svelte'),
		loadProgress: () => import('../tools/internet-routing/progress.svelte')
	},
	'error-detection': {
		title: 'CRC & parity',
		icon: ScanSearchIcon,
		description:
			'Divide by generators, use parity in two dimensions and measure Hamming distances.',
		load: () => import('../tools/error-detection/ErrorDetection.svelte'),
		loadProgress: () => import('../tools/error-detection/progress.svelte')
	},
	'link-layer-quiz': {
		title: 'Link layer quiz',
		icon: LinkIcon,
		description: 'Frames, adapters, shared media and reliable links.',
		load: () => import('../tools/link-layer-quiz/LinkLayerQuiz.svelte'),
		loadProgress: () => import('../tools/link-layer-quiz/progress.svelte')
	},
	'vhdl-quiz': {
		title: 'VHDL quiz',
		icon: BracesIcon,
		description: 'Multiple choice: entities, processes, reading code, testbenches and simulation.',
		load: () => import('../tools/vhdl-quiz/VhdlQuiz.svelte'),
		loadProgress: () => import('../tools/vhdl-quiz/progress.svelte')
	},
	'signal-values': {
		title: 'Signal values & delays',
		icon: ActivityIcon,
		description: 'Combine values of std_logic, and find out which pulses get through a delay.',
		load: () => import('../tools/signal-values/SignalValues.svelte'),
		loadProgress: () => import('../tools/signal-values/progress.svelte')
	},
	'logic-circuits': {
		title: 'Gates, multiplexers & encoders',
		icon: CircuitBoardIcon,
		description: 'Evaluate gates in VHDL, select inputs and encode them with priorities.',
		load: () => import('../tools/logic-circuits/LogicCircuits.svelte'),
		loadProgress: () => import('../tools/logic-circuits/progress.svelte')
	},
	adders: {
		title: 'Adders',
		icon: PlusIcon,
		description: 'Follow the carries through ripple-carry and carry-lookahead adders.',
		load: () => import('../tools/adders/Adders.svelte'),
		loadProgress: () => import('../tools/adders/progress.svelte')
	},
	'flip-flops': {
		title: 'Latches & flip-flops',
		icon: ToggleLeftIcon,
		description: 'Set, reset and toggle, and read timing diagrams of latches and flip-flops.',
		load: () => import('../tools/flip-flops/FlipFlops.svelte'),
		loadProgress: () => import('../tools/flip-flops/progress.svelte')
	},
	'state-machines': {
		title: 'Registers & state machines',
		icon: WorkflowIcon,
		description: 'Shift registers, pattern detectors, counters, Moore and Mealy machines.',
		load: () => import('../tools/state-machines/StateMachines.svelte'),
		loadProgress: () => import('../tools/state-machines/progress.svelte')
	},
	multipliers: {
		title: 'Multipliers',
		icon: AsteriskIcon,
		description: 'Add up partial products, and multiply step by step with add and shift.',
		load: () => import('../tools/multipliers/Multipliers.svelte'),
		loadProgress: () => import('../tools/multipliers/progress.svelte')
	},
	'memory-trainer': {
		title: 'Memory',
		icon: Grid3x3Icon,
		description:
			'Check the timing of write accesses, describe RAM in VHDL and compare kinds of memory.',
		load: () => import('../tools/memory-trainer/MemoryTrainer.svelte'),
		loadProgress: () => import('../tools/memory-trainer/progress.svelte')
	},
	'interest-trainer': {
		title: 'Interest',
		icon: PercentIcon,
		description:
			'Simple, compound and continuous interest, effective rates, and counting interest days.',
		load: () => import('../tools/interest-trainer/InterestTrainer.svelte'),
		loadProgress: () => import('../tools/interest-trainer/progress.svelte')
	},
	'annuity-trainer': {
		title: 'Annuities',
		icon: CalendarClockIcon,
		description:
			'Present and final values of regular payments, perpetuities, and how long money lasts.',
		load: () => import('../tools/annuity-trainer/AnnuityTrainer.svelte'),
		loadProgress: () => import('../tools/annuity-trainer/progress.svelte')
	},
	'loan-trainer': {
		title: 'Loan repayment',
		icon: HandCoinsIcon,
		description:
			'Fill in repayment plans, and calculate annuities, remaining debt and effective rates.',
		load: () => import('../tools/loan-trainer/LoanTrainer.svelte'),
		loadProgress: () => import('../tools/loan-trainer/progress.svelte')
	},
	'static-investment': {
		title: 'Static investment methods',
		icon: ScaleIcon,
		description: 'Compare costs, profits, profitability and payback times of an average year.',
		load: () => import('../tools/static-investment/StaticInvestment.svelte'),
		loadProgress: () => import('../tools/static-investment/progress.svelte')
	},
	'npv-trainer': {
		title: 'Net present value & internal rate',
		icon: TrendingUpIcon,
		description: 'Discount payments, compare projects, and read net present value curves.',
		load: () => import('../tools/npv-trainer/NpvTrainer.svelte'),
		loadProgress: () => import('../tools/npv-trainer/progress.svelte')
	},
	'investment-decisions': {
		title: 'Investment decisions',
		icon: TargetIcon,
		description: 'Annuities, dynamic payback, limited budgets, taxes and critical values.',
		load: () => import('../tools/investment-decisions/InvestmentDecisions.svelte'),
		loadProgress: () => import('../tools/investment-decisions/progress.svelte')
	},
	'financing-forms': {
		title: 'Forms of financing',
		icon: LandmarkIcon,
		description:
			'Internal and external sources, equity and debt, and their effect on the balance sheet.',
		load: () => import('../tools/financing-forms/FinancingForms.svelte'),
		loadProgress: () => import('../tools/financing-forms/progress.svelte')
	},
	'stock-trainer': {
		title: 'Shares',
		icon: ChartCandlestickIcon,
		description: 'Dividends, preference shares, going public, order books and auction prices.',
		load: () => import('../tools/stock-trainer/StockTrainer.svelte'),
		loadProgress: () => import('../tools/stock-trainer/progress.svelte')
	},
	'capital-increase': {
		title: 'Capital increases & depreciation',
		icon: LayersIcon,
		description: 'Subscription rights, mixed prices, and machines bought from depreciation.',
		load: () => import('../tools/capital-increase/CapitalIncrease.svelte'),
		loadProgress: () => import('../tools/capital-increase/progress.svelte')
	},
	'bond-trainer': {
		title: 'Bonds',
		icon: ScrollTextIcon,
		description: 'Prices, yields, accrued interest and duration.',
		load: () => import('../tools/bond-trainer/BondTrainer.svelte'),
		loadProgress: () => import('../tools/bond-trainer/progress.svelte')
	},
	'term-structure': {
		title: 'Yield curve',
		icon: ChartSplineIcon,
		description: 'Spot and forward rates, bootstrapping, and prices with a rate for each term.',
		load: () => import('../tools/term-structure/TermStructure.svelte'),
		loadProgress: () => import('../tools/term-structure/progress.svelte')
	},
	'return-statistics': {
		title: 'Return statistics',
		icon: ChartNoAxesCombinedIcon,
		description: 'Average and log returns, volatility, normal distributions and Bayes’ theorem.',
		load: () => import('../tools/return-statistics/ReturnStatistics.svelte'),
		loadProgress: () => import('../tools/return-statistics/progress.svelte')
	},
	'risk-decisions': {
		title: 'Decisions under risk',
		icon: UmbrellaIcon,
		description: 'Expected utility, certainty equivalents, insurance and attitudes to risk.',
		load: () => import('../tools/risk-decisions/RiskDecisions.svelte'),
		loadProgress: () => import('../tools/risk-decisions/progress.svelte')
	},
	'portfolio-trainer': {
		title: 'Portfolios & CAPM',
		icon: ChartPieIcon,
		description: 'Return and risk of portfolios, diversification, beta and expected returns.',
		load: () => import('../tools/portfolio-trainer/PortfolioTrainer.svelte'),
		loadProgress: () => import('../tools/portfolio-trainer/progress.svelte')
	},
	'behavioral-finance': {
		title: 'Behavioral finance',
		icon: BrainIcon,
		description: 'Multiple choice: efficient markets, prospect theory, biases and heuristics.',
		load: () => import('../tools/behavioral-finance/BehavioralFinance.svelte'),
		loadProgress: () => import('../tools/behavioral-finance/progress.svelte')
	}
} satisfies Record<string, Tool>;

export type ToolSlug = keyof typeof tools;
