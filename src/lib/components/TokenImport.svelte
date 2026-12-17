<!--
	@component
	Asks for the password of an imported token, then syncs with its credentials.
-->
<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { sync } from '#lib/sync.svelte.js';
	import { openToken, type Token } from '#lib/token.js';

	/** The dialog is open while there is one. */
	let { token = $bindable() }: { token: Token | undefined } = $props();

	let password = $state('');
	let opening = $state(false);
	let wrong = $state(false);

	function close() {
		token = undefined;
		password = '';
		wrong = false;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!token) return;
		opening = true;
		const credentials = await openToken(token, password);
		opening = false;
		wrong = !credentials;
		if (!credentials) return;
		close();
		const result = await sync.connect(credentials);
		if (result === 'failed') toast.error(sync.error ?? 'Sync failed');
		else if (result !== 'conflict') toast.success('Sync is set up');
	}
</script>

<Dialog.Root bind:open={() => token !== undefined, (open) => !open && close()}>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>Import token</Dialog.Title>
			<Dialog.Description class="font-serif text-base">
				This file contains credentials for syncing. Enter the password it was exported with.
			</Dialog.Description>
		</Dialog.Header>
		<form onsubmit={submit} class="space-y-4">
			<Field.Field class="gap-2">
				<Field.Label for="import-password">Password</Field.Label>
				<Input
					id="import-password"
					type="password"
					autocomplete="off"
					bind:value={password}
					aria-invalid={wrong || undefined}
				/>
				{#if wrong}
					<p role="alert" class="text-sm text-destructive">
						Wrong password, or the file is damaged.
					</p>
				{/if}
			</Field.Field>
			<Button type="submit" disabled={opening || !password}>
				{opening ? 'Decrypting…' : 'Import and sync'}
			</Button>
		</form>
	</Dialog.Content>
</Dialog.Root>
