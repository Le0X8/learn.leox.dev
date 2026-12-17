<!--
	@component
	Asks which version to keep when the bucket has one from elsewhere.
-->
<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { createBackup } from '#lib/backup.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { memoryStats, type MemoryStats } from '#lib/memory-stats.js';
	import { formatMoment, toGermanDate } from '#lib/planner.js';
	import { sync } from '#lib/sync.svelte.js';
	import { timeAgo } from '#lib/time-ago.js';

	let remote = $derived(sync.conflict);
	let uploadedAt = $derived(new Date(remote?.upload.at ?? 0));
	let here = $derived(remote && memoryStats(createBackup(localStorage).data));
	let there = $derived(remote && memoryStats(remote.data));

	const rows: { label: string; value: (stats: MemoryStats) => string }[] = [
		{ label: 'Exercises', value: ({ exercises }) => exercises.toLocaleString('en') },
		{ label: 'Topics mastered', value: ({ mastered }) => String(mastered) },
		{ label: 'Topics started', value: ({ started }) => String(started) },
		{ label: 'Stars', value: ({ stars }) => stars.toLocaleString('en') },
		{ label: 'Days with practice', value: ({ days }) => String(days) },
		{ label: 'Last practice', value: ({ lastDay }) => (lastDay ? toGermanDate(lastDay) : '–') }
	];

	/** Nothing gets lost by taking the other version. */
	let untouched = $derived(here && here.exercises === (sync.syncedExercises ?? 0));

	async function keepRemote() {
		try {
			await sync.keepRemote();
			toast.success('Using the uploaded version');
		} catch {
			toast.error('The browser refused to save the uploaded version');
		}
		await invalidateAll();
	}

	async function keepLocal() {
		if ((await sync.keepLocal()) === 'uploaded')
			toast.success('Uploaded the version of this browser');
		else if (sync.error) toast.error(sync.error);
	}
</script>

<AlertDialog.Root bind:open={() => remote !== undefined, (open) => !open && sync.postpone()}>
	<!-- Short enough for phones, where all of it should be visible. -->
	<AlertDialog.Content
		class="max-h-[calc(100svh-2rem)] gap-4 overflow-y-auto p-4 data-[size=default]:max-w-[min(24rem,calc(100%-2rem))] sm:gap-6 sm:p-6 data-[size=default]:sm:max-w-xl"
	>
		{#if remote && here && there}
			<AlertDialog.Header>
				<AlertDialog.Title class="max-sm:text-base">
					There is progress from another place
				</AlertDialog.Title>
				<AlertDialog.Description class="font-serif text-base leading-snug">
					Uploaded {timeAgo(uploadedAt.getTime(), sync.now)} from
					<strong class="font-semibold text-foreground">{remote.upload.device}</strong>
					({remote.upload.timeZone}), on {formatMoment(uploadedAt)}. Which version do you want to
					keep?
				</AlertDialog.Description>
			</AlertDialog.Header>

			<Table.Root
				class="max-sm:text-xs max-sm:**:data-[slot=table-cell]:py-1 max-sm:**:data-[slot=table-head]:h-7"
			>
				<Table.Header>
					<Table.Row>
						<Table.Head class="px-1"><span class="sr-only">Progress</span></Table.Head>
						<Table.Head class="px-1 text-right">This browser</Table.Head>
						<Table.Head class="px-1 text-right">Uploaded</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each rows as { label, value } (label)}
						{@const differs = value(here) !== value(there)}
						<Table.Row>
							<Table.Cell class="px-1 whitespace-normal text-muted-foreground">{label}</Table.Cell>
							{#each [here, there] as stats, index (index)}
								<Table.Cell class={['px-1 text-right tabular-nums', differs && 'font-semibold']}>
									{value(stats)}
								</Table.Cell>
							{/each}
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>

			<p class="text-xs text-muted-foreground sm:text-sm">
				{#if untouched}
					You haven’t finished any exercises in this browser since its last sync, so the uploaded
					version should be the right one.
				{:else}
					There are exercises in this browser that were never uploaded.
				{/if}
				The other version stays available in the sync settings.
			</p>

			<!-- The decision stays visible, even if the rest has to scroll. -->
			<AlertDialog.Footer
				class="sticky -bottom-4 -mx-4 -mb-4 bg-popover px-4 pt-1 pb-4 max-sm:gap-1.5 max-sm:*:h-8 sm:static sm:m-0 sm:p-0"
			>
				<AlertDialog.Cancel variant="ghost" class="sm:mr-auto">Decide later</AlertDialog.Cancel>
				<Button variant="outline" onclick={keepLocal}>Keep this browser’s</Button>
				<Button variant={untouched ? 'default' : 'outline'} onclick={keepRemote}>
					Use the uploaded one
				</Button>
			</AlertDialog.Footer>
		{/if}
	</AlertDialog.Content>
</AlertDialog.Root>
