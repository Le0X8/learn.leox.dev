<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import UploadIcon from '@lucide/svelte/icons/upload';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { createBackup, parseBackup, restoreBackup, type Backup } from '#lib/backup.js';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import SyncConflict from '#lib/components/SyncConflict.svelte';
	import SyncSettings from '#lib/components/SyncSettings.svelte';
	import TokenImport from '#lib/components/TokenImport.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { downloadJson } from '#lib/download.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { sync } from '#lib/sync.svelte.js';
	import { timeAgo } from '#lib/time-ago.js';
	import { parseToken, type Token } from '#lib/token.js';

	let fileInput: HTMLInputElement;
	let selected = $state.raw<Backup>();
	let confirming = $state(false);
	let token = $state.raw<Token>();
	let settingsOpen = $state(false);

	let selectedDate = $derived(
		selected &&
			new Date(selected.exportedAt).toLocaleString('en-GB', {
				dateStyle: 'medium',
				timeStyle: 'short'
			})
	);

	function exportData() {
		const backup = createBackup(localStorage);
		downloadJson(`zufaulzumlernen-${backup.exportedAt.slice(0, 10)}.json`, backup);
		toast.success('Progress exported');
	}

	async function selectFile() {
		const file = fileInput.files?.[0];
		if (!file) return;
		const text = await file.text();
		fileInput.value = ''; // Allow picking the same file again.
		token = parseToken(text);
		if (token) return;
		const backup = parseBackup(text);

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

	async function syncNow() {
		const result = await sync.sync();
		if (result === 'uploaded') toast.success('Progress uploaded');
		else if (result === 'unchanged') toast.success('Everything is up to date');
		else if (result === 'failed') toast.error(sync.error ?? 'Sync failed');
	}

	let status = $derived.by(() => {
		if (!sync.credentials) return 'Progress and bookmarks are saved in this browser only.';
		if (sync.busy) return 'Syncing…';
		if (sync.error) return `Sync failed. ${sync.error}`;
		const last =
			sync.lastAt === undefined ? 'Not synced yet' : `Synced ${timeAgo(sync.lastAt, sync.now)}`;
		return sync.changed && sync.lastAt !== undefined ? `${last}, with changes since then` : last;
	});
</script>

<!-- The length of the status changes, so on phones it is last, and otherwise it wraps in its own column. -->
<div class="gap-x-4 sm:flex">
	<div class="flex flex-wrap gap-2">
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
		{#if !saved.ready || sync.credentials}
			<Button
				variant="outline"
				size="sm"
				class={['relative', !saved.ready && 'hidden in-[.has-sync]:inline-flex']}
				disabled={sync.busy}
				title={sync.changed ? 'There are changes to upload' : 'Everything is uploaded'}
				onclick={syncNow}
			>
				<RefreshCwIcon class={sync.busy ? 'motion-safe:animate-spin' : undefined} /> Sync now
				{#if sync.changed}
					<span class="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary" aria-hidden="true"
					></span>
				{/if}
			</Button>
			<Button
				variant="outline"
				size="icon-sm"
				class={saved.ready ? undefined : 'hidden in-[.has-sync]:inline-flex'}
				aria-label="Sync settings"
				title="Sync settings"
				onclick={() => (settingsOpen = true)}
			>
				<SettingsIcon />
			</Button>
		{/if}
		{#if !sync.credentials}
			<Button
				variant="outline"
				size="sm"
				class={saved.ready ? undefined : 'in-[.has-sync]:hidden'}
				onclick={() => (settingsOpen = true)}
			>
				<RefreshCwIcon /> Sync
			</Button>
		{/if}
	</div>
	<p
		class={[
			'mt-2 text-sm sm:order-first sm:mt-0 sm:min-h-7 sm:flex-1 sm:content-center',
			!saved.ready && 'in-[.has-sync]:invisible',
			sync.credentials && sync.error && !sync.busy ? 'text-destructive' : 'text-muted-foreground'
		]}
	>
		{status}
	</p>
</div>

<ConfirmDialog
	bind:open={confirming}
	title="Replace your saved progress?"
	description="The export from {selectedDate} overwrites the progress and bookmarks in this browser."
	action="Replace"
	onconfirm={importSelected}
/>

<TokenImport bind:token />
<SyncSettings bind:open={settingsOpen} />
<SyncConflict />
