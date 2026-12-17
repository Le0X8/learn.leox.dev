<!--
	@component
	Placeholder for a section of the home page. Hidden, until a class of app.html shows it.
-->
<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	interface Props {
		title: string;
		class: string;
		/** Sections without buttons have a lower heading. */
		headingClass?: string;
	}

	let { title, class: className, headingClass = 'min-h-9' }: Props = $props();
</script>

<div class={['hidden flex-col', className]} aria-hidden="true">
	<div class={['mb-3 flex items-center', headingClass]}>
		<p class="text-2xl font-semibold tracking-tight max-[22rem]:text-xl">{title}</p>
	</div>
	<Skeleton class="min-h-0 flex-1 rounded-xl" />
</div>
