<script lang="ts">
	import type { ToolProps } from '#lib/catalog/index.js';
	import FinanceTrainer from '#lib/finance/FinanceTrainer.svelte';
	import { trainer } from './progress.svelte';

	let { trackTime }: ToolProps = $props();
</script>

<FinanceTrainer {trainer} {trackTime} />
