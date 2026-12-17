<!--
	@component
	One exercise from question to explanation. Mount it in a `{#key exercise}` block:
	all answer state belongs to a single exercise.
-->
<script lang="ts" generics="Kind extends string, Visual">
	import { untrack, type Snippet } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import CodeBlock from '#lib/components/CodeBlock.svelte';
	import ElapsedTime from '#lib/components/ElapsedTime.svelte';
	import RichText from '#lib/components/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { formatDuration, Stopwatch } from '#lib/stopwatch.js';
	import {
		check,
		fieldsOf,
		type CustomField,
		type Exercise,
		type Field as AnswerField,
		type Verdict
	} from './exercise';
	import type { ExamMode } from './question-context';
	import ExerciseTable from './ExerciseTable.svelte';

	interface Props {
		exercise: Exercise<Kind, Visual>;
		/** Milliseconds after which a correct answer counts as slow. */
		target: number;
		trackTime: boolean;
		/** The user's usual time for this kind of exercise, for comparison. */
		medianTime?: number;
		/** Called once, for the first well-formed attempt (or for giving up before one). */
		onresult: (correct: boolean, time: number) => void;
		onnext: () => void;
		hintLabel?: string;
		/** Show the solution right after a wrong answer, instead of asking again. */
		singleAttempt?: boolean;
		nextLabel?: string;
		exam?: ExamMode;
		visual?: Snippet<[Visual]>;
		customField?: Snippet<[CustomField]>;
	}

	let {
		exercise,
		target,
		trackTime,
		medianTime,
		onresult,
		onnext,
		hintLabel = 'Show hint',
		singleAttempt = false,
		nextLabel = 'Next exercise',
		exam,
		visual,
		customField
	}: Props = $props();

	// Always runs, so switching tracking on mid-exercise still shows the right time.
	const stopwatch = new Stopwatch();
	if (!document.hidden) stopwatch.start();
	// The median changes once this attempt is recorded; compare against the one before it.
	const previousMedian = untrack(() => medianTime);

	let fields = $derived(fieldsOf(exercise));
	let looseFields = $derived(exercise.fields ?? []);

	let inputs = $state<Record<string, string>>(untrack(() => ({ ...exam?.answers })));
	let verdicts = $state.raw<Record<string, Verdict>>({});
	let attempted = $state(false);
	let showHint = $state(false);
	let outcome = $state<'open' | 'solved' | 'revealed'>('open');

	let done = $derived(outcome !== 'open');
	/** Table cells are too small for notes, so the first one is shown below the tables. */
	let tableNote = $derived.by(() => {
		if (done) return;
		const inTables = fields.filter((field) => !looseFields.includes(field));
		return inTables
			.map((field) => verdicts[field.id])
			.find((verdict) => verdict?.status === 'malformed')?.note;
	});
	let hasWrong = $derived(Object.values(verdicts).some((verdict) => verdict.status === 'wrong'));

	function recordAttempt(correct: boolean) {
		if (!attempted) onresult(correct, stopwatch.elapsed);
		attempted = true;
	}

	const checkAll = () =>
		Object.fromEntries(fields.map((field) => [field.id, check(field, inputs[field.id] ?? '')]));

	/** Only points out what can't be read, and only once: the answer may stay incomplete. */
	function submitExam() {
		const malformed = Object.entries(checkAll()).filter(
			([id, { status }]) => status === 'malformed' && inputs[id]
		);
		const noted = malformed.every(([id]) => verdicts[id]);
		if (noted) onnext();
		else verdicts = Object.fromEntries(malformed);
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (done) return;
		if (exam) return submitExam();
		verdicts = checkAll();
		const statuses = Object.values(verdicts).map((verdict) => verdict.status);
		if (statuses.includes('malformed')) return;

		const correct = statuses.every((status) => status === 'correct');
		recordAttempt(correct);
		if (correct) finish('solved');
		// Picking from the remaining options after being told it's wrong teaches nothing.
		else if (
			singleAttempt ||
			fields.every((field) => ['choice', 'multiple'].includes(field.format.control))
		)
			finish('revealed');
	}

	function reveal() {
		if (!exam) recordAttempt(false);
		verdicts = checkAll();
		const solved = Object.values(verdicts).every(({ status }) => status === 'correct');
		finish(exam && solved ? 'solved' : 'revealed');
	}

	function finish(result: 'solved' | 'revealed') {
		stopwatch.stop();
		outcome = result;
	}

	/** Yes and no fit next to each other, other options get a line each. */
	const isShort = (field: AnswerField) => field.format.options?.length === 2;

	/** Multiple choice: the selected options are stored one per line. */
	const selectedOptions = (field: AnswerField) => (inputs[field.id] ?? '').split('\n');

	function toggleOption(field: AnswerField, option: string, selected: boolean) {
		const others = selectedOptions(field).filter((other) => other && other !== option);
		inputs[field.id] = (selected ? [...others, option] : others).join('\n');
	}

	const isSelected = (field: AnswerField, option: string) =>
		selectedOptions(field).includes(option);

	/** How an option is highlighted once the answer is known. */
	function markOf(field: AnswerField, option: string): 'correct' | 'failed' | undefined {
		if (!done) return undefined;
		if (field.answer.split('\n').includes(option)) return 'correct';
		return isSelected(field, option) ? 'failed' : undefined;
	}

	type Mark = ReturnType<typeof markOf>;

	/** The selected option is teal until it is checked. */
	const optionClass = (mark: Mark) => [
		'min-h-9 w-full rounded-md border px-3 py-2 font-serif text-base leading-snug font-normal text-foreground [-webkit-tap-highlight-color:transparent] pointer-fine:has-focus-visible:ring-3 pointer-fine:has-focus-visible:ring-ring/50',
		mark === 'correct' &&
			'border-correct bg-correct/10 has-data-checked:border-correct has-data-checked:bg-correct/10 dark:has-data-checked:border-correct dark:has-data-checked:bg-correct/10',
		mark === 'failed' &&
			'border-failed bg-failed/10 has-data-checked:border-failed has-data-checked:bg-failed/10 dark:has-data-checked:border-failed dark:has-data-checked:bg-failed/10',
		!mark && 'has-data-checked:border-primary dark:has-data-checked:border-primary',
		!done && 'hover:bg-muted/50'
	];

	const controlClass = (mark: Mark) => [
		// The whole option has a ring on computers.
		'pointer-fine:focus-visible:ring-0',
		mark && 'disabled:opacity-100 [&_.lucide-circle]:bg-white',
		mark === 'correct' &&
			'border-correct data-checked:border-correct data-checked:bg-correct data-checked:text-white dark:data-checked:bg-correct',
		mark === 'failed' &&
			'border-failed data-checked:border-failed data-checked:bg-failed data-checked:text-white dark:data-checked:bg-failed'
	];

	const focus = (node: HTMLElement) => node.focus();

	/** Focusing must not scroll past the question: in tall exercises, the first field is far below. */
	function focusFirstField(node: HTMLElement) {
		node.focus({ preventScroll: true });
		const form = node.closest('form');
		// After "Next exercise", the page may still be scrolled down.
		if (form && form.getBoundingClientRect().top < 0) form.scrollIntoView();
	}

	/** Radio buttons swallow Enter; make it submit here like in the text fields. */
	function submitOnEnter(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		if (event.key !== 'Enter' || done) return;
		// Otherwise the same key press also clicks "Next exercise", which receives focus on submit.
		event.preventDefault();
		event.currentTarget.closest('form')?.requestSubmit();
	}

	if (untrack(() => exam?.handedIn)) reveal();
	$effect(() => {
		if (exam && !exam.handedIn) exam.onchange({ ...inputs });
	});
</script>

<svelte:document
	onvisibilitychange={() => (document.hidden ? stopwatch.pause() : stopwatch.start())}
/>

{#snippet tableField(field: AnswerField)}
	{@const verdict = verdicts[field.id]}
	{@const wrong = verdict && verdict.status !== 'correct'}
	<Input
		bind:value={inputs[field.id]}
		readonly={done}
		aria-label={field.label}
		aria-invalid={wrong ? true : undefined}
		inputmode={field.format.inputMode}
		autocomplete="off"
		autocapitalize="off"
		spellcheck="false"
		style="width: calc({field.format.width ?? 6}ch + 1.25rem)"
		{@attach field === fields[0] && focusFirstField}
		class={['h-8 px-2 font-mono', verdict?.status === 'correct' && 'border-correct']}
	/>
	{#if outcome === 'revealed' && wrong}
		<span class="mt-1 block pl-2 font-semibold">
			<span class="sr-only">Answer:</span>
			{field.answer}
		</span>
	{/if}
{/snippet}

{#snippet outcomeIcon(mark: Mark, selected: boolean)}
	{#if mark === 'correct'}
		{#if !selected}<span class="font-sans text-sm text-muted-foreground">Missed</span>{/if}
		<CheckIcon class="size-4 text-correct" aria-label="Correct answer" />
	{:else if mark === 'failed'}
		<XIcon class="size-4 text-failed" aria-label="Wrong answer" />
	{/if}
{/snippet}

<form onsubmit={submit} class="scroll-mt-4">
	<Card.Root>
		<Card.Header>
			<Card.Title class="max-w-prose font-serif text-xl leading-snug font-normal">
				<RichText text={exercise.question} />
			</Card.Title>
			{#if trackTime}
				<Card.Action><ElapsedTime {stopwatch} {target} /></Card.Action>
			{/if}
			<div
				class="flex flex-wrap gap-x-8 gap-y-1 pt-2 font-mono text-2xl font-semibold empty:hidden sm:text-3xl"
			>
				{#each exercise.given ?? [] as value (value)}
					<span class="wrap-anywhere">{value}</span>
				{/each}
			</div>
		</Card.Header>

		<Card.Content class="space-y-6">
			{#if exercise.code}
				<CodeBlock code={exercise.code} />
			{/if}

			{#if exercise.figure}{@render visual?.(exercise.figure)}{/if}

			{#if exercise.givenTables}
				<div class="flex flex-wrap gap-x-8 gap-y-5">
					{#each exercise.givenTables as table, index (index)}
						<ExerciseTable {table} />
					{/each}
				</div>
			{/if}

			{#if exercise.tables}
				{#if exercise.givenTables}<Separator />{/if}
				<div class="flex flex-wrap gap-x-8 gap-y-5">
					{#each exercise.tables as table, index (index)}
						<ExerciseTable {table} cell={tableField} />
					{/each}
				</div>
				{#if tableNote}<Field.Error>{tableNote}</Field.Error>{/if}
			{/if}

			{#if looseFields.length}
				<div class={['grid gap-5', looseFields.length > 1 && 'sm:grid-cols-2']}>
					{#each looseFields as field (field.id)}
						{@const verdict = verdicts[field.id]}
						{@const wrong = verdict && verdict.status !== 'correct'}
						<Field.Field
							data-invalid={wrong && !(done && field.format.options) ? true : undefined}
							class="content-start gap-2"
						>
							{#if field.format.control === 'custom'}
								{@render customField?.({
									field,
									value: inputs[field.id] ?? '',
									setValue: (value: string) => (inputs[field.id] = value),
									done
								})}
							{:else if field.format.control === 'multiple'}
								<Field.Description id="several-{field.id}">
									Multiple choice: select all that apply.
								</Field.Description>
								<div
									role="group"
									aria-label={field.label}
									aria-describedby="several-{field.id}"
									class="grid max-w-prose gap-2"
								>
									{#each field.format.options ?? [] as option, index (option)}
										{@const mark = markOf(field, option)}
										<Field.Label class={optionClass(mark)}>
											<Checkbox
												bind:checked={
													() => isSelected(field, option),
													(checked) => toggleOption(field, option, checked)
												}
												disabled={done}
												onkeydown={submitOnEnter}
												class={controlClass(mark)}
												{@attach field === fields[0] && index === 0 && focusFirstField}
											/>
											<span class="flex-1"><RichText text={option} /></span>
											{@render outcomeIcon(mark, isSelected(field, option))}
										</Field.Label>
									{/each}
								</div>
							{:else if field.format.control === 'choice'}
								{#if fields.length > 1}
									<Field.Title class="leading-snug">{field.label}</Field.Title>
									{#if field.german}
										<Field.Description lang="de">{field.german}</Field.Description>
									{/if}
								{:else if !isShort(field)}
									<Field.Description>Single choice: select one answer.</Field.Description>
								{/if}
								<RadioGroup.Root
									bind:value={() => inputs[field.id] ?? '', (value) => (inputs[field.id] = value)}
									disabled={done}
									aria-label={field.label}
									onkeydown={submitOnEnter}
									class={isShort(field) ? 'flex w-fit flex-wrap gap-2' : 'max-w-prose gap-2'}
								>
									{#each field.format.options ?? [] as option, index (option)}
										{@const mark = markOf(field, option)}
										{@const short = isShort(field)}
										<Field.Label
											class={[
												optionClass(mark),
												short && 'w-fit font-sans text-sm',
												short && option.length <= 3 && 'capitalize'
											]}
										>
											<RadioGroup.Item
												value={option}
												aria-invalid={!done && wrong && isSelected(field, option)
													? true
													: undefined}
												class={controlClass(mark)}
												{@attach field === fields[0] && index === 0 && focusFirstField}
											/>
											<span class="flex-1"><RichText text={option} /></span>
											{@render outcomeIcon(mark, true)}
										</Field.Label>
									{/each}
								</RadioGroup.Root>
							{:else}
								<Field.Label for="answer-{field.id}">{field.label}</Field.Label>
								{#if field.german}
									<Field.Description id="german-{field.id}" lang="de">
										{field.german}
									</Field.Description>
								{/if}
								<Input
									id="answer-{field.id}"
									bind:value={inputs[field.id]}
									readonly={done}
									inputmode={field.format.inputMode}
									autocomplete="off"
									autocapitalize="off"
									spellcheck="false"
									aria-invalid={wrong ? true : undefined}
									aria-describedby="german-{field.id} feedback-{field.id}"
									{@attach field === fields[0] && focusFirstField}
									class="max-w-sm font-mono"
								/>
							{/if}
							<div id="feedback-{field.id}" class="text-sm text-foreground empty:hidden">
								{#if done && field.format.options}
									<!-- Already marked in the list. -->
								{:else if verdict?.status === 'correct'}
									<p class="flex items-center gap-1.5">
										<CheckIcon class="size-4 text-correct" aria-hidden="true" /> Correct
									</p>
								{:else if outcome === 'revealed'}
									{#if field.format.control !== 'custom'}
										<p>Answer: <strong class="font-mono">{field.answer}</strong></p>
									{/if}
								{:else if verdict}
									<Field.Error>{verdict.note ?? 'Not quite'}</Field.Error>
								{/if}
							</div>
						</Field.Field>
					{/each}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2">
				{#if exam}
					<Button type={done ? 'button' : 'submit'} onclick={done ? onnext : undefined}>
						{nextLabel}
					</Button>
				{:else if done}
					<Button onclick={onnext} {@attach focus}>{nextLabel}</Button>
				{:else}
					<Button type="submit">Check</Button>
					{#if exercise.hint && !showHint}
						<Button variant="outline" onclick={() => (showHint = true)}>{hintLabel}</Button>
					{/if}
					<Button variant="outline" onclick={reveal}>Show solution</Button>
				{/if}
				<p role="status" class="ml-1 text-sm text-muted-foreground">
					{#if exam}
						{#if outcome === 'solved'}Correct.{/if}
					{:else if outcome === 'solved'}
						{#if trackTime}
							Solved in {formatDuration(stopwatch.elapsed)}{stopwatch.elapsed > target
								? `, over the ${formatDuration(target)} target`
								: ''}.
							{#if previousMedian !== undefined}
								Your median was {formatDuration(previousMedian)}.
							{/if}
						{:else}
							Solved.
						{/if}
					{:else if outcome === 'revealed'}
						Compare with the explanation below.
					{:else if hasWrong}
						Try again, or show the solution.
					{/if}
				</p>
			</div>

			{#if done}
				<Separator />
				{#if exercise.solution}{@render visual?.(exercise.solution)}{/if}
				<ol
					class={[
						'max-w-prose space-y-1.5 font-serif text-lg leading-snug',
						exercise.explanation.length > 1 && 'list-decimal pl-5'
					]}
				>
					{#each exercise.explanation as step (step)}
						<li><RichText text={step} /></li>
					{/each}
				</ol>
			{:else if showHint && exercise.hint}
				<Separator />
				{@render visual?.(exercise.hint)}
			{/if}
		</Card.Content>
	</Card.Root>
</form>
