<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import Trainer from '#lib/trainer/Trainer.svelte';
	import BitRows from './BitRows.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();

	/** What each number of one-bits inside an octet means. */
	const octetTable = Array.from({ length: 8 }, (_, index) => {
		const bits = index + 1;
		const step = 2 ** (8 - bits);
		return { bits, mask: 256 - step, step, prefixes: [0, 8, 16, 24].map((base) => base + bits) };
	});
</script>

<Trainer
	{trainer}
	{trackTime}
	hintLabel="Show in binary"
	reference={{ title: 'Octet cheat sheet', content: octets }}
>
	{#snippet visual(rows)}
		<BitRows {rows} />
	{/snippet}
</Trainer>

{#snippet octets()}
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head>Prefixes</Table.Head>
				<Table.Head class="text-right">One-bits in octet</Table.Head>
				<Table.Head class="text-right">Mask octet</Table.Head>
				<Table.Head class="text-right">Block step</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body class="font-mono tabular-nums">
			{#each octetTable as row (row.bits)}
				<Table.Row>
					<Table.Cell>{row.prefixes.map((prefix) => `/${prefix}`).join(' ')}</Table.Cell>
					<Table.Cell class="text-right">{row.bits}</Table.Cell>
					<Table.Cell class="text-right">{row.mask}</Table.Cell>
					<Table.Cell class="text-right">{row.step}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}
