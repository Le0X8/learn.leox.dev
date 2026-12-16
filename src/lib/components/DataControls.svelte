<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import UploadIcon from '@lucide/svelte/icons/upload';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { createBackup, parseBackup, restoreBackup, type Backup } from '#lib/backup.js';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	let fileInput: HTMLInputElement;
	let selected = $state.raw<Backup>();
	let confirming = $state(false);

	let selectedDate = $derived(
		selected &&
			new Date(selected.exportedAt).toLocaleString('en-GB', {
				dateStyle: 'medium',
				timeStyle: 'short'
			})
	);

	function exportData() {
		const backup = createBackup(localStorage);
		const url = URL.createObjectURL(
			new Blob([JSON.stringify(backup, null, '\t')], { type: 'application/json' })
		);
		const link = document.createElement('a');
		link.href = url;
		link.download = `zufaulzumlernen-${backup.exportedAt.slice(0, 10)}.json`;
		link.click();
		URL.revokeObjectURL(url);
		toast.success('Progress exported');
	}

	async function selectFile() {
		const file = fileInput.files?.[0];
		if (!file) return;
		const backup = parseBackup(await file.text());
		fileInput.value = ''; // Allow picking the same file again.

		if (!backup) {
			toast.error(`${file.name} is not a zufaulzumlernen export`);
			return;
		}
		selected = backup;
		confirming = true;
	}

	async function importSelected() {
		if (!selected) return;
		try {
			restoreBackup(selected, localStorage);
			toast.success('Progress imported');
		} catch {
			toast.error('Import failed: the browser refused to save the data');
		}
		// Browsers only notify other tabs; this makes every Persisted value in this one reload too.
		window.dispatchEvent(new StorageEvent('storage'));
		await invalidateAll();
	}
</script>

<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
	<p class="text-sm text-muted-foreground">
		Progress and favorites are saved in this browser only.
	</p>
	<div class="flex gap-2">
		<Button variant="outline" size="sm" onclick={exportData}>
			<DownloadIcon /> Export
		</Button>
		<Button variant="outline" size="sm" onclick={() => fileInput.click()}>
			<UploadIcon /> Import
		</Button>
		<input
			bind:this={fileInput}
			type="file"
			accept=".json,application/json"
			onchange={selectFile}
			hidden
		/>
	</div>
</div>

<ConfirmDialog
	bind:open={confirming}
	title="Replace your saved progress?"
	description="The export from {selectedDate} overwrites the progress and favorites in this browser."
	action="Replace"
	onconfirm={importSelected}
/>
