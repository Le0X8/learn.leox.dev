import type { RingStyle } from '#lib/achievements.js';

/** Colors of the gradient along the daily ring. */
export const ringColors: Record<RingStyle, readonly string[]> = {
	teal: ['[stop-color:var(--color-primary)]'],
	ocean: ['[stop-color:var(--color-sky-400)]', '[stop-color:var(--color-blue-700)]'],
	ember: ['[stop-color:var(--color-amber-400)]', '[stop-color:var(--color-red-600)]'],
	aurora: [
		'[stop-color:var(--color-emerald-400)]',
		'[stop-color:var(--color-cyan-500)]',
		'[stop-color:var(--color-violet-600)]'
	],
	gold: [
		'[stop-color:var(--color-yellow-300)]',
		'[stop-color:var(--color-amber-600)]',
		'[stop-color:var(--color-yellow-400)]'
	],
	prism: [
		'[stop-color:var(--color-rose-500)]',
		'[stop-color:var(--color-amber-400)]',
		'[stop-color:var(--color-emerald-500)]',
		'[stop-color:var(--color-sky-500)]',
		'[stop-color:var(--color-violet-600)]'
	],
	circuit: [
		'[stop-color:var(--color-lime-300)]',
		'[stop-color:var(--color-green-700)]',
		'[stop-color:var(--color-lime-400)]'
	],
	plasma: [
		'[stop-color:var(--color-fuchsia-500)]',
		'[stop-color:var(--color-indigo-500)]',
		'[stop-color:var(--color-pink-400)]'
	],
	forest: ['[stop-color:var(--color-lime-400)]', '[stop-color:var(--color-emerald-700)]'],
	blossom: [
		'[stop-color:var(--color-pink-300)]',
		'[stop-color:var(--color-rose-500)]',
		'[stop-color:var(--color-fuchsia-300)]'
	],
	copper: [
		'[stop-color:var(--color-orange-300)]',
		'[stop-color:var(--color-amber-800)]',
		'[stop-color:var(--color-orange-400)]'
	],
	chrome: [
		'[stop-color:var(--color-zinc-300)]',
		'[stop-color:var(--color-zinc-600)]',
		'[stop-color:var(--color-zinc-400)]'
	],
	fiber: [
		'[stop-color:var(--color-cyan-200)]',
		'[stop-color:var(--color-blue-500)]',
		'[stop-color:var(--color-cyan-300)]',
		'[stop-color:var(--color-indigo-600)]'
	],
	neon: ['[stop-color:var(--color-cyan-400)]', '[stop-color:var(--color-fuchsia-500)]'],
	lightning: [
		'[stop-color:var(--color-yellow-300)]',
		'[stop-color:var(--color-indigo-700)]',
		'[stop-color:var(--color-yellow-200)]'
	],
	supernova: [
		'[stop-color:var(--color-yellow-200)]',
		'[stop-color:var(--color-orange-500)]',
		'[stop-color:var(--color-rose-600)]',
		'[stop-color:var(--color-purple-800)]'
	]
};
