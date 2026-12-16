/** IPv4 addresses are unsigned 32-bit numbers; `>>> 0` undoes JavaScript's signed bitwise results. */

export function parseIp(text: string): number | null {
	const octets = text.trim().split('.');
	if (octets.length !== 4) return null;
	let ip = 0;
	for (const octet of octets) {
		// No leading zeros: some systems read "010" as octal.
		if (!/^(0|[1-9]\d{0,2})$/.test(octet) || Number(octet) > 255) return null;
		ip = ip * 256 + Number(octet);
	}
	return ip;
}

export function formatIp(ip: number): string {
	return [24, 16, 8, 0].map((shift) => (ip >>> shift) & 255).join('.');
}

/** Accepts "/26" and "26". */
export function parsePrefix(text: string): number | null {
	const match = /^\/?\s*(\d{1,2})$/.exec(text.trim());
	return match && Number(match[1]) <= 32 ? Number(match[1]) : null;
}

export function formatCidr(ip: number, prefix: number): string {
	return `${formatIp(ip)}/${prefix}`;
}

/** Number of addresses in a block, including network and broadcast address. */
export function blockSize(prefix: number): number {
	return 2 ** (32 - prefix);
}

export function maskOf(prefix: number): number {
	return 2 ** 32 - blockSize(prefix);
}

export function networkOf(ip: number, prefix: number): number {
	return (ip & maskOf(prefix)) >>> 0;
}

export function broadcastOf(ip: number, prefix: number): number {
	return networkOf(ip, prefix) + blockSize(prefix) - 1;
}

/** Usable host addresses; only meaningful up to /30. */
export function usableHosts(prefix: number): number {
	return blockSize(prefix) - 2;
}

/** Bits from most to least significant, grouped by octet. */
export function octetBits(ip: number): string[] {
	return [24, 16, 8, 0].map((shift) => ((ip >>> shift) & 255).toString(2).padStart(8, '0'));
}
