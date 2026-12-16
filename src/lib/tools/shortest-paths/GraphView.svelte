<!--
	@component
	Routers and links with their costs. Failed links are dashed, a path can be highlighted.
-->
<script lang="ts">
	import { connects, type Edge, type Graph } from './graph';

	interface Props {
		graph: Graph;
		failed?: Edge[];
		path?: string[];
		hideCosts?: boolean;
	}

	let { graph, failed = [], path = [], hideCosts = false }: Props = $props();

	let wide = $derived(new Set(graph.nodes.map(({ y }) => Math.round(y * 3))).size < 3);
	/** Drawn in real pixels, so the labels stay readable on phones. */
	let available = $state(0);
	let width = $derived(Math.min(560, available || 560));
	let height = $derived(wide ? 220 : 320);

	let lines = $derived(
		graph.edges.map((edge) => {
			const from = graph.nodes.find(({ name }) => name === edge.a)!;
			const to = graph.nodes.find(({ name }) => name === edge.b)!;
			return {
				...edge,
				x1: from.x * width,
				y1: from.y * height,
				x2: to.x * width,
				y2: to.y * height,
				failed: failed.some((other) => connects(other, edge.a, edge.b)),
				onPath: path.some((name, index) => index > 0 && connects(edge, path[index - 1], name))
			};
		})
	);
</script>

<figure class="max-w-xl" bind:clientWidth={available}>
	<svg viewBox="0 0 {width} {height}" class="block w-full max-w-140" aria-hidden="true">
		{#each lines as { a, b, cost, x1, y1, x2, y2, failed, onPath } (a + b)}
			{@const x = (x1 + x2) / 2}
			{@const y = (y1 + y2) / 2}
			<line
				{x1}
				{y1}
				{x2}
				{y2}
				class={onPath ? 'stroke-primary' : 'stroke-muted-foreground'}
				stroke-width={onPath ? 4 : 1.5}
				stroke-dasharray={failed ? '3 7' : undefined}
			/>
			{#if failed}
				<path
					d="M -6 -6 L 6 6 M 6 -6 L -6 6"
					transform="translate({x} {y})"
					class="stroke-destructive"
					stroke-width="2.5"
				/>
			{:else if !hideCosts}
				<!-- The outline in the background color keeps the number readable on the line. -->
				<text
					{x}
					{y}
					text-anchor="middle"
					dominant-baseline="central"
					paint-order="stroke"
					stroke-width="9"
					stroke-linejoin="round"
					class="fill-foreground stroke-card font-mono text-lg font-semibold"
				>
					{cost}
				</text>
			{/if}
		{/each}
		{#each graph.nodes as { name, x, y } (name)}
			{@const onPath = path.includes(name)}
			<circle
				cx={x * width}
				cy={y * height}
				r="17"
				class={onPath ? 'fill-primary stroke-primary' : 'fill-muted stroke-muted-foreground'}
				stroke-width="1.5"
			/>
			<text
				x={x * width}
				y={y * height}
				text-anchor="middle"
				dominant-baseline="central"
				class={['text-base font-semibold', onPath ? 'fill-primary-foreground' : 'fill-foreground']}
			>
				{name}
			</text>
		{/each}
	</svg>
	<figcaption class="sr-only">
		Links:
		{lines
			.map(
				({ a, b, cost, failed }) =>
					`${a} to ${b}${failed ? ', failed' : hideCosts ? '' : `, cost ${cost}`}`
			)
			.join('; ')}
	</figcaption>
</figure>
