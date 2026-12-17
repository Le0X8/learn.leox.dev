import { networkOf } from '../cidr-trainer/ipv4';

export interface Route {
	ip: number;
	prefix: number;
	link: number;
}

/** Longest prefix match. A route with prefix 0 fits every address. */
export function lookup(routes: readonly Route[], address: number): Route {
	return routes
		.filter(({ ip, prefix }) => prefix === 0 || networkOf(address, prefix) === ip)
		.reduce((best, route) => (route.prefix > best.prefix ? route : best));
}

export interface Packet {
	source: string;
	destination: string;
	port: number;
}

/** Missing fields fit every packet. */
export interface Rule {
	match: Partial<Packet>;
	action: string;
}

/** Rules are in descending order of priority. */
export function firstMatch(rules: readonly Rule[], packet: Packet): number {
	return rules.findIndex(({ match }) =>
		(Object.keys(match) as (keyof Packet)[]).every((key) => match[key] === packet[key])
	);
}
