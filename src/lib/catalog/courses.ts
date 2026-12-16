import type { ToolSlug } from './tools';

export interface ToolGroup {
	slug: string;
	/** German term for the topic. */
	title: string;
	/** Symlinks into the tool registry, in display order. */
	tools: ToolSlug[];
}

export interface Course {
	/** Directory name and URL segment. */
	slug: string;
	short: string;
	/** Official (German) module title. */
	title: string;
	titleEn: string;
	/** Thematic subdirectories, in display order. */
	groups: ToolGroup[];
}

export const courses: Course[] = [
	{
		slug: 'rvs',
		short: 'RvS',
		title: 'Rechnernetze und verteilte Systeme',
		titleEn: 'Computer Networks and Distributed Systems',
		groups: [
			{ slug: 'basics', title: 'Grundlagen', tools: ['network-basics', 'latency-trainer'] },
			{
				slug: 'application-layer',
				title: 'Anwendungsschicht',
				tools: ['http-quiz', 'dns-resolution']
			},
			{
				slug: 'transport-layer',
				title: 'Transportschicht',
				tools: [
					'port-trainer',
					'checksum-trainer',
					'reliable-transfer',
					'tcp-trainer',
					'congestion-control'
				]
			},
			{
				slug: 'network-layer',
				title: 'Vermittlungsschicht',
				tools: ['cidr-trainer', 'fragmentation', 'shortest-paths', 'distance-vector', 'ip-services']
			},
			{ slug: 'link-layer', title: 'Sicherungsschicht', tools: ['hamming-trainer'] },
			{ slug: 'security', title: 'Netzwerksicherheit', tools: ['encryption-quiz'] },
			{ slug: 'programming', title: 'Netzwerkprogrammierung', tools: ['c-memory', 'socket-quiz'] }
		]
	}
];
