<!--
	@component
	Prose with IP addresses, prefixes, powers of two and `backticked` code set in the mono font.
	At 0.8em, its lowercase letters are as tall as those of the serif font around it.
-->
<script lang="ts">
	let { text }: { text: string } = $props();

	/** Split on a capture group: every odd part is a match. */
	let parts = $derived(text.split(/(`[^`]+`|\d+(?:\.\d+){3}(?:\/\d+)?|\/\d+|\d+\^\d+)/));
</script>

{#each parts as part, index (index)}{#if index % 2}<code class="text-[0.8em]">
			{part.replaceAll('`', '')}
		</code>{:else}{part}{/if}{/each}
