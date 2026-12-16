<!--
	@component
	The hosts of a DNS query. Clicking them one after the other draws numbered arrows.
-->
<script lang="ts">
	import LaptopIcon from '@lucide/svelte/icons/laptop';
	import ServerIcon from '@lucide/svelte/icons/server';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import { hosts, type Host } from './exercises';

	interface Props {
		path: Host[];
		onchange: (path: Host[]) => void;
		readonly: boolean;
	}

	let { path, onchange, readonly }: Props = $props();

	/** Centers, relative to the diagram. */
	const positions: Record<Host, { x: number; y: number }> = {
		root: { x: 0.7, y: 0.1 },
		tld: { x: 0.3, y: 0.1 },
		local: { x: 0.83, y: 0.5 },
		authoritative: { x: 0.17, y: 0.5 },
		client: { x: 0.7, y: 0.9 },
		target: { x: 0.3, y: 0.9 }
	};
	const all = Object.keys(hosts) as Host[];

	let width = $state(0);
	let height = $state(0);
	let boxWidth = $derived(Math.min(136, width * 0.31));
	const boxHeight = 56;

	let arrows = $derived(
		path.slice(1).map((to, index) => {
			const start = positions[path[index]];
			const end = positions[to];
			const dx = (end.x - start.x) * width;
			const dy = (end.y - start.y) * height;
			const length = Math.hypot(dx, dy) || 1;
			// Keep to the right, so that query and answer don't cover each other.
			const side = { x: (-dy / length) * 10, y: (dx / length) * 10 };
			/** Share of the way that is hidden behind a box. */
			const hidden = Math.min(
				(boxWidth / 2 + 5) / Math.abs(dx || 0.001),
				(boxHeight / 2 + 5) / Math.abs(dy || 0.001)
			);
			const at = (share: number) => ({
				x: start.x * width + dx * share + side.x,
				y: start.y * height + dy * share + side.y
			});
			return {
				from: at(hidden),
				to: at(1 - hidden),
				// Off center, so the numbers of opposite arrows don't touch.
				label: at(hidden + (1 - 2 * hidden) * 0.36),
				angle: (Math.atan2(dy, dx) * 180) / Math.PI
			};
		})
	);

	function add(host: Host) {
		if (!readonly && path.at(-1) !== host) onchange([...path, host]);
	}
</script>

<div class="space-y-3">
	{#if !readonly}
		<p class="text-sm text-muted-foreground">
			Click the host where the first arrow starts, then every host the messages go to.
		</p>
	{/if}

	<div
		class="relative aspect-square max-h-104 w-full max-w-2xl sm:aspect-[8/5]"
		bind:clientWidth={width}
		bind:clientHeight={height}
	>
		{#each all as host (host)}
			<button
				type="button"
				onclick={() => add(host)}
				disabled={readonly}
				class={[
					'absolute flex -translate-1/2 flex-col items-center justify-center gap-0.5 rounded-md border bg-card px-1 text-center text-xs leading-tight font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 enabled:hover:bg-muted',
					!readonly && host === path.at(-1) && 'border-primary ring-1 ring-primary'
				]}
				style:left="{positions[host].x * 100}%"
				style:top="{positions[host].y * 100}%"
				style:width="{boxWidth}px"
				style:height="{boxHeight}px"
			>
				{#if host === 'client' || host === 'target'}
					<LaptopIcon class="size-4 text-muted-foreground" aria-hidden="true" />
				{:else}
					<ServerIcon class="size-4 text-muted-foreground" aria-hidden="true" />
				{/if}
				{hosts[host]}
			</button>
		{/each}

		<svg class="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
			{#each arrows as { from, to, label, angle }, index (index)}
				<line
					x1={from.x}
					y1={from.y}
					x2={to.x}
					y2={to.y}
					class="stroke-foreground"
					stroke-width="1.5"
				/>
				<path
					d="M 1 0 L -8 -4.5 L -8 4.5 Z"
					transform="translate({to.x} {to.y}) rotate({angle})"
					class="fill-foreground"
				/>
				<circle cx={label.x} cy={label.y} r="9" class="fill-primary" />
				<text
					x={label.x}
					y={label.y}
					text-anchor="middle"
					dominant-baseline="central"
					class="fill-primary-foreground text-xs font-semibold"
				>
					{index + 1}
				</text>
			{/each}
		</svg>
	</div>

	<ol class="sr-only" aria-label="Arrows">
		{#each path.slice(1) as to, index (index)}
			<li>{hosts[path[index]]} to {hosts[to]}</li>
		{/each}
	</ol>

	{#if !readonly}
		<div class="flex gap-2">
			<Button
				variant="outline"
				size="sm"
				disabled={!path.length}
				onclick={() => onchange(path.length === 2 ? [] : path.slice(0, -1))}
			>
				<Undo2Icon /> Undo
			</Button>
			<Button variant="outline" size="sm" disabled={!path.length} onclick={() => onchange([])}>
				<XIcon /> Clear
			</Button>
		</div>
	{/if}
</div>
