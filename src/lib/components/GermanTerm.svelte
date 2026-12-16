<!--
	@component
	The German term after an English heading or label, always with the same distance. Put a space (or
	`gap-1` in flex containers) before it.
-->
<script lang="ts">
	let { term }: { term: string } = $props();
</script>

<span lang="de" class="ml-2 font-normal text-muted-foreground">{term}</span>
