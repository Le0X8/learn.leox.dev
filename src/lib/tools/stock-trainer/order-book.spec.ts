import { expect, it } from 'vitest';
import { auctionPrices, fillMarketOrder, volumesAt, type Order } from './order-book';

const orders: Order[] = [
	{ side: 'buy', quantity: 30 },
	{ side: 'buy', quantity: 50, limit: 12 },
	{ side: 'buy', quantity: 40, limit: 10 },
	{ side: 'sell', quantity: 20 },
	{ side: 'sell', quantity: 45, limit: 11 },
	{ side: 'sell', quantity: 60, limit: 12 }
];

it('adds up all orders that accept a price', () => {
	expect(volumesAt(orders, 10)).toEqual({ demand: 120, supply: 20, traded: 20, surplus: 100 });
	expect(volumesAt(orders, 12)).toEqual({ demand: 80, supply: 125, traded: 80, surplus: -45 });
});

it('finds the price with the highest turnover', () => {
	expect(auctionPrices(orders, [10, 11, 12, 13])).toEqual([12]);
});

it('fills a market order from the best offers', () => {
	const offers = [
		{ price: 5, quantity: 10 },
		{ price: 6, quantity: 20 }
	];
	expect(fillMarketOrder(offers, 15)).toBe(80);
});
