<!--
	@component
	Placeholder for a section of the home page. Hidden, until a class of app.html shows it.
-->
<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	let { title, class: className }: { title: string; class: string } = $props();
</script>

<div class={['hidden flex-col', className]} aria-hidden="true">
	<div class="mb-3 flex min-h-9 items-center">
		<p class="text-2xl font-semibold tracking-tight">{title}</p>
	</div>
	<Skeleton class="min-h-0 flex-1 rounded-xl" />
</div>
