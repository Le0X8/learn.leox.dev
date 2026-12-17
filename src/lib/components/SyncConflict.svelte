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
	<AlertDialog.Content class="sm:max-w-xl">
		{#if remote && here && there}
			<AlertDialog.Header>
				<AlertDialog.Title>There is progress from another place</AlertDialog.Title>
				<AlertDialog.Description class="font-serif text-base">
					Uploaded {timeAgo(uploadedAt.getTime(), sync.now)} from
					<strong class="font-semibold text-foreground">{remote.upload.device}</strong>
					({remote.upload.timeZone}), on {formatMoment(uploadedAt)}. Which version do you want to
					keep?
				</AlertDialog.Description>
			</AlertDialog.Header>

			<Table.Root>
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

			<p class="text-sm text-muted-foreground">
				{#if untouched}
					You haven’t finished any exercises in this browser since its last sync, so the uploaded
					version should be the right one.
				{:else}
					There are exercises in this browser that were never uploaded.
				{/if}
				The other version stays available in the sync settings until the next time you have to choose.
			</p>

			<AlertDialog.Footer>
				<AlertDialog.Cancel variant="ghost" class="sm:mr-auto">Decide later</AlertDialog.Cancel>
				<Button variant="outline" onclick={keepLocal}>Keep this browser’s</Button>
				<Button variant={untouched ? 'default' : 'outline'} onclick={keepRemote}>
					Use the uploaded one
				</Button>
			</AlertDialog.Footer>
		{/if}
	</AlertDialog.Content>
</AlertDialog.Root>
