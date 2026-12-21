/** Matching of orders in an auction (Auktion) and in continuous trading. */

export interface Order {
	side: 'buy' | 'sell';
	quantity: number;
	/** Missing for orders at any price (market orders). */
	limit?: number;
}

const accepts = (order: Order, price: number) =>
	order.limit === undefined || (order.side === 'buy' ? order.limit >= price : order.limit <= price);

export function volumesAt(orders: readonly Order[], price: number) {
	const total = (side: Order['side']) =>
		orders
			.filter((order) => order.side === side && accepts(order, price))
			.reduce((sum, { quantity }) => sum + quantity, 0);
	const [demand, supply] = [total('buy'), total('sell')];
	return { demand, supply, traded: Math.min(demand, supply), surplus: demand - supply };
}

/** Prices with the highest turnover. */
export function auctionPrices(orders: readonly Order[], prices: readonly number[]): number[] {
	const traded = prices.map((price) => volumesAt(orders, price).traded);
	const most = Math.max(...traded);
	return prices.filter((_, index) => traded[index] === most);
}

/** What an unlimited order pays or gets: it takes the best offers one after the other. */
export function fillMarketOrder(
	offers: readonly { price: number; quantity: number }[],
	quantity: number
): number {
	let left = quantity;
	let total = 0;
	for (const offer of offers) {
		const taken = Math.min(left, offer.quantity);
		total += taken * offer.price;
		left -= taken;
	}
	return total;
}
