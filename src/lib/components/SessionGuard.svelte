<!--
	@component
	Watches over a run or a boss fight, which have to be done in one go: ends it after a break, and asks
	before the user leaves by accident.
-->
<script lang="ts">
	import { beforeNavigate, goto } from '$app/navigation';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import type { QuestionSession } from '#lib/question-session.svelte.js';

	interface Props {
		session: QuestionSession | undefined;
		/** Of the question whether to leave. */
		title: string;
		description: string;
		action: string;
		/** The user ended it, and stays on the page. */
		onend: () => void;
		/** Set this when the user wants to end it. */
		leaving?: boolean;
	}

	let { session, title, description, action, onend, leaving = $bindable(false) }: Props = $props();

	/** Where a link led to. Otherwise, the user wants to stay on the page. */
	let destination: URL | undefined;
	let confirmed = false;

	$effect(() => {
		if (!leaving) destination = undefined;
	});

	beforeNavigate(({ cancel, to, type }) => {
		if (!session?.running || session.complete || confirmed) return;
		cancel();
		if (type === 'leave') return; // The browser asks by itself.
		destination = to?.url;
		leaving = true;
	});
	async function leave() {
		if (!destination) {
			onend();
			return;
		}
		confirmed = true;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- It is where a link led to.
		await goto(destination);
	}

	$effect(() => {
		const current = session;
		if (!current) return;
		const timer = setInterval(() => current.check(), 5000);
		return () => clearInterval(timer);
	});
	// The result is at the top, and the last solution may have been long.
	$effect(() => {
		if (session?.closed) scrollTo(0, 0);
	});
	const noteInput = () => session?.noteInput();
</script>

<svelte:window
	onpointerdown={noteInput}
	onpointermove={noteInput}
	onkeydown={noteInput}
	onwheel={noteInput}
/>
<svelte:document onvisibilitychange={() => session?.setHidden(document.hidden)} />

<ConfirmDialog bind:open={leaving} {title} {description} {action} onconfirm={leave} />
