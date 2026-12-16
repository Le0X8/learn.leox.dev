<script lang="ts">
	interface Metric {
		label: string;
		/** Explanation shown on hover. */
		title?: string;
		value: number | string;
	}

	let { metrics }: { metrics: Metric[] } = $props();
</script>

<dl class="grid grid-cols-3 gap-x-4 gap-y-3">
	{#each metrics as { label, title, value } (label)}
		<div {title}>
			<dt class="text-sm text-muted-foreground">{label}</dt>
			<dd class="text-xl font-semibold tabular-nums">{value}</dd>
		</div>
	{/each}
</dl>
