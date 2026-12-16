<script lang="ts">
	import FolderXIcon from '@lucide/svelte/icons/folder-x';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

<svelte:head>
	<title>{page.status} · zufaulzumlernen</title>
</svelte:head>

<Empty.Root>
	<Empty.Header>
		<Empty.Media variant="icon"><FolderXIcon /></Empty.Media>
		<Empty.Title>
			<h1>{page.status === 404 ? 'No such file or directory' : 'Something went wrong'}</h1>
		</Empty.Title>
		<Empty.Description class="font-serif text-base">{page.error?.message}</Empty.Description>
	</Empty.Header>
	<Empty.Content>
		<Button href={resolve('/')}>Back to all courses</Button>
	</Empty.Content>
</Empty.Root>
