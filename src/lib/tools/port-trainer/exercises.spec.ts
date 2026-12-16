import { expect, it } from 'vitest';
import { countSockets } from './exercises';

const segment = (sourceIp: string, sourcePort: number, targetPort: number) => ({
	sourceIp,
	sourcePort,
	targetIp: '10.0.0.1',
	targetPort
});

it('tells TCP connections apart by all four values, UDP sockets by the destination', () => {
	const segments = [
		segment('10.0.0.2', 50000, 22),
		segment('10.0.0.2', 50000, 22),
		segment('10.0.0.3', 50000, 22),
		segment('10.0.0.3', 50001, 22),
		segment('10.0.0.3', 50001, 25)
	];
	expect(countSockets(segments, 'tcp')).toBe(4);
	expect(countSockets(segments, 'udp')).toBe(2);
});
