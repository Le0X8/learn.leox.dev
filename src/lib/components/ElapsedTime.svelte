<script lang="ts">
	import TimerIcon from '@lucide/svelte/icons/timer';
	import { formatDuration, type Stopwatch } from '#lib/stopwatch.js';

	interface Props {
		stopwatch: Stopwatch;
		/** Milliseconds after which a correct answer counts as slow. */
		target: number;
	}

	let { stopwatch, target }: Props = $props();

	let elapsed = $derived(stopwatch.elapsed);

	$effect(() => {
		const interval = setInterval(() => (elapsed = stopwatch.elapsed), 200);
		return () => clearInterval(interval);
	});
</script>

<span
	role="timer"
	aria-label="Elapsed and target time"
	class="flex items-center gap-1.5 font-mono text-sm text-muted-foreground tabular-nums"
>
	<TimerIcon class={['size-4', elapsed > target && 'text-slow']} aria-hidden="true" />
	<span class={[elapsed > target && 'text-foreground']}>{formatDuration(elapsed)}</span>
	/ {formatDuration(target)}
</span>
