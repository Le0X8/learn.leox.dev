<!--
	@component
	Date field in the format DD.MM.YYYY with a calendar. Browsers format native date fields
	by their own language, so they can't be used for this.
-->
<script lang="ts">
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import { parseDate } from '@internationalized/date';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { fromGermanDate, toGermanDate } from '#lib/planner.js';

	interface Props {
		id: string;
		/** YYYY-MM-DD */
		value: string | undefined;
		/** Only called with existing days. */
		onchange: (value: string) => void;
		describedby?: string;
	}

	let { id, value, onchange, describedby }: Props = $props();

	let open = $state(false);
	let text = $derived(value ? toGermanDate(value) : '');
	let invalid = $state(false);

	function commit() {
		const date = fromGermanDate(text);
		invalid = !date && text.trim() !== '';
		if (date) onchange(date);
		// Only the remove button deletes a date.
		else if (!invalid && value) text = toGermanDate(value);
	}
</script>

<div class="flex gap-2">
	<Input
		{id}
		bind:value={text}
		placeholder="DD.MM.YYYY"
		autocomplete="off"
		class="w-36 tabular-nums"
		aria-invalid={invalid ? true : undefined}
		aria-describedby="{id}-error {describedby}"
		oninput={() => (invalid = false)}
		onchange={commit}
	/>
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="outline" size="icon" aria-label="Open calendar">
					<CalendarIcon />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-auto p-0" align="start">
			<Calendar
				type="single"
				locale="en-GB"
				weekStartsOn={1}
				bind:value={
					() => (value ? parseDate(value) : undefined),
					(date) => {
						if (!date) return;
						invalid = false;
						onchange(date.toString());
						text = toGermanDate(date.toString());
						open = false;
					}
				}
			/>
		</Popover.Content>
	</Popover.Root>
</div>
<p id="{id}-error" class="text-sm text-destructive empty:hidden" role="alert">
	{#if invalid}Enter an existing day like 08.02.2027.{/if}
</p>
