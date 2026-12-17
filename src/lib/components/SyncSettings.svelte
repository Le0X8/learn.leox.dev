<!--
	@component
	Dialog with the credentials of the bucket, and their export.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import UnplugIcon from '@lucide/svelte/icons/unplug';
	import { toast } from 'svelte-sonner';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { downloadJson } from '#lib/download.js';
	import { BucketError, readMemory } from '#lib/s3.js';
	import { parseCredentials } from '#lib/sync.js';
	import { sync } from '#lib/sync.svelte.js';
	import { createToken, minPasswordLength } from '#lib/token.js';

	let { open = $bindable() }: { open: boolean } = $props();

	let form = $state({
		endpoint: '',
		bucket: '',
		region: '',
		accessKeyId: '',
		secretAccessKey: '',
		device: ''
	});
	let checking = $state(false);
	let error = $state('');
	let password = $state('');
	let repeated = $state('');
	let passwordError = $state('');
	let disconnecting = $state(false);

	const fields = [
		{ id: 'endpoint', label: 'Endpoint', placeholder: 'https://s3.example.org' },
		{ id: 'bucket', label: 'Bucket' },
		{ id: 'region', label: 'Region', placeholder: 'Automatic' },
		{ id: 'accessKeyId', label: 'Access key' },
		{ id: 'secretAccessKey', label: 'Secret key' }
	] as const;

	function reset() {
		const { endpoint, bucket, region, accessKeyId } = sync.credentials ?? {};
		form = {
			endpoint: endpoint ?? '',
			bucket: bucket ?? '',
			region: region ?? '',
			accessKeyId: accessKeyId ?? '',
			// Never shown again. If it stays empty, the saved one is used.
			secretAccessKey: '',
			device: sync.device
		};
		error = password = repeated = passwordError = '';
	}

	$effect(() => {
		if (open) untrack(reset);
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const { device, ...values } = form;
		const credentials = parseCredentials({
			...values,
			secretAccessKey: values.secretAccessKey || sync.credentials?.secretAccessKey
		});
		if (!credentials) {
			error = 'Enter an https endpoint, the name of the bucket, and both keys.';
			return;
		}
		error = '';
		checking = true;
		try {
			// Only working credentials replace the saved ones.
			await readMemory(credentials);
		} catch (reason) {
			error = reason instanceof BucketError ? reason.message : 'Something unexpected went wrong.';
			return;
		} finally {
			checking = false;
		}
		sync.device = device;
		open = false;
		const result = await sync.connect(credentials);
		if (result === 'failed') toast.error(sync.error ?? 'Sync failed');
		else if (result !== 'conflict') toast.success('Sync is set up');
	}

	async function exportToken(event: SubmitEvent) {
		event.preventDefault();
		if (!sync.credentials) return;
		if (password.length < minPasswordLength) {
			passwordError = `Use at least ${minPasswordLength} characters.`;
			return;
		}
		if (password !== repeated) {
			passwordError = 'The passwords are different.';
			return;
		}
		downloadJson('zufaulzumlernen-token.json', await createToken(sync.credentials, password));
		password = repeated = passwordError = '';
		toast.success('Token exported');
	}

	function disconnect() {
		sync.disconnect();
		open = false;
		toast.success('Sync is switched off in this browser');
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		class="max-h-[calc(100svh-2rem)] gap-4 overflow-y-auto p-4 sm:max-w-lg sm:gap-6 sm:p-6"
	>
		<Dialog.Header>
			<Dialog.Title>Sync with a bucket</Dialog.Title>
			<Dialog.Description class="font-serif text-base">
				Saves your progress to your own S3-compatible storage, every five minutes if something
				changed. Only the file <code class="font-mono text-[0.8em]">
					zufaulzumlernen/memory.json
				</code>
				is used.
			</Dialog.Description>
		</Dialog.Header>

		<form onsubmit={save} class="space-y-4" novalidate>
			<div class="grid gap-4 sm:grid-cols-2">
				{#each fields as { id, label, ...attributes } (id)}
					{@const secret = id === 'secretAccessKey'}
					<Field.Field class={['gap-2', id === 'endpoint' && 'sm:col-span-2']}>
						<Field.Label for="sync-{id}">{label}</Field.Label>
						<Input
							id="sync-{id}"
							bind:value={form[id]}
							type={secret ? 'password' : 'text'}
							autocomplete="off"
							autocapitalize="off"
							spellcheck="false"
							class="font-mono"
							{...attributes}
							{...secret && sync.credentials ? { placeholder: 'Saved, empty keeps it' } : {}}
						/>
					</Field.Field>
				{/each}
				<Field.Field class="gap-2 sm:col-span-2">
					<Field.Label for="sync-device">Name of this device</Field.Label>
					<Input id="sync-device" bind:value={form.device} autocomplete="off" />
					<Field.Description>
						Shown on your other devices when they find your upload.
					</Field.Description>
				</Field.Field>
			</div>
			<p class="text-sm text-muted-foreground">
				The keys are saved unencrypted in this browser, and are never part of an export of your
				progress. Use ones that can only access this bucket.
			</p>
			{#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
			<Button type="submit" disabled={checking || sync.busy}>
				{checking ? 'Checking…' : 'Save and sync'}
			</Button>
		</form>

		{#if sync.credentials}
			<form onsubmit={exportToken} class="space-y-4 border-t pt-4" novalidate>
				<div>
					<h3 class="font-medium">Export token</h3>
					<p class="text-sm text-muted-foreground">
						An encrypted file with these credentials. Import it in another browser to sync there
						too. Without the password, nobody can read it, not even you.
					</p>
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					<Field.Field class="gap-2">
						<Field.Label for="token-password">Password</Field.Label>
						<Input
							id="token-password"
							type="password"
							autocomplete="new-password"
							bind:value={password}
						/>
					</Field.Field>
					<Field.Field class="gap-2">
						<Field.Label for="token-repeated">Repeat password</Field.Label>
						<Input
							id="token-repeated"
							type="password"
							autocomplete="new-password"
							bind:value={repeated}
						/>
					</Field.Field>
				</div>
				{#if passwordError}<p role="alert" class="text-sm text-destructive">{passwordError}</p>{/if}
				<Button type="submit" variant="outline"><KeyRoundIcon /> Export token</Button>
			</form>

			<div class="flex flex-wrap gap-2 border-t pt-4">
				{#if sync.replaced}
					{@const { device, backup } = sync.replaced}
					<Button
						variant="outline"
						title="From {device}. You decided against it the last time there were two versions."
						onclick={() => downloadJson('zufaulzumlernen-replaced.json', backup)}
					>
						<DownloadIcon /> Download replaced version
					</Button>
				{/if}
				<Button variant="outline" onclick={() => (disconnecting = true)}>
					<UnplugIcon /> Stop syncing
				</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<ConfirmDialog
	bind:open={disconnecting}
	title="Stop syncing in this browser?"
	description="The credentials are removed from this browser. Your progress stays, here and in the bucket."
	action="Stop syncing"
	onconfirm={disconnect}
/>
