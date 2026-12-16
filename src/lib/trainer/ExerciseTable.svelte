<!--
	@component
	A table of fixed text and answer fields. Read-only unless `cell` draws the fields.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import type { ExerciseTable, Field } from './exercise';

	let { table, cell }: { table: ExerciseTable; cell?: Snippet<[Field]> } = $props();
</script>

<div class="min-w-0">
	{#if table.caption}
		<p class="mb-1 font-medium">{table.caption}</p>
	{/if}
	<Table.Root class="w-auto">
		<Table.Header>
			<Table.Row class="hover:bg-transparent">
				{#each table.head as heading, index (index)}
					<Table.Head class="h-8 px-2 text-muted-foreground">{heading}</Table.Head>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each table.rows as row, rowIndex (rowIndex)}
				<Table.Row class="hover:bg-transparent">
					{#each row as content, index (index)}
						<Table.Cell class={['px-2 py-1.5', index > 0 && 'font-mono tabular-nums']}>
							{#if typeof content === 'string'}
								{content}
							{:else}
								{@render cell?.(content)}
							{/if}
						</Table.Cell>
					{/each}
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
