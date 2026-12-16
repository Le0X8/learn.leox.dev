<script lang="ts">
	import { Label } from '#lib/components/ui/label/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { saved } from '#lib/persisted.svelte.js';
	import TrainerSkeleton from '#lib/trainer/TrainerSkeleton.svelte';
	import { timeTracking } from '#lib/time-tracking.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let ToolComponent = $derived(data.component);
	let trackTime = $derived(timeTracking.isOn(data.slug));
</script>

<svelte:head>
	<title>{data.title} · {data.course.short}</title>
</svelte:head>

<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
	<h1 class="text-2xl font-semibold tracking-tight text-balance">{data.title}</h1>
	<div class="flex items-center gap-2">
		<Switch id="track-time" bind:checked={() => trackTime, () => timeTracking.toggle(data.slug)} />
		<Label for="track-time">Track time</Label>
	</div>
</div>
<!-- At least as tall as the screen, so that the footer doesn't jump while loading or between exercises. -->
<div class="min-h-svh">
	{#if saved.ready}
		<ToolComponent {trackTime} />
	{:else}
		<TrainerSkeleton />
	{/if}
</div>
