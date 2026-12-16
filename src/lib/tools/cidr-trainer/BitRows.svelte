<script lang="ts">
	import type { BitRow } from './exercises';
	import { formatIp, octetBits } from './ipv4';

	let { rows }: { rows: BitRow[] } = $props();
</script>

<div>
	<p class="flex gap-4 text-sm text-muted-foreground" aria-hidden="true">
		<span><span class="font-mono font-semibold text-primary">01</span> network bits</span>
		<span><span class="font-mono font-semibold text-muted-foreground">01</span> host bits</span>
	</p>
	<dl class="mt-2 space-y-2 font-mono">
		{#each rows as row (row.label)}
			<div class="grid gap-x-4 md:grid-cols-[6rem_1fr_auto] md:items-baseline">
				<dt class="font-sans text-sm text-muted-foreground">{row.label}</dt>
				<dd class="order-last text-sm md:order-none" aria-hidden="true">
					<span class="inline-flex gap-[0.6em] text-[clamp(0.6rem,3.5vw,0.95rem)]">
						{#each octetBits(row.ip) as octet, index (index)}
							{@const split = Math.min(8, Math.max(0, row.prefix - index * 8))}
							<span class="whitespace-nowrap">
								<span class="font-semibold text-primary">{octet.slice(0, split)}</span><span
									class="text-muted-foreground"
								>
									{octet.slice(split)}
								</span>
							</span>
						{/each}
					</span>
				</dd>
				<dd class="text-sm tabular-nums md:text-right">{formatIp(row.ip)}/{row.prefix}</dd>
			</div>
		{/each}
	</dl>
</div>
