<!--
	@component
	Learning days and exam date. Only bookmarked courses can be planned; the box keeps its size, so that
	nothing moves while loading or when the bookmark changes.
-->
<script lang="ts">
	import BookmarkIcon from '@lucide/svelte/icons/bookmark';
	import XIcon from '@lucide/svelte/icons/x';
	import { examName, type Course } from '#lib/catalog/index.js';
	import DateInput from '#lib/components/DateInput.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import GermanTerm from '#lib/components/GermanTerm.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { currentDay, formatLongDay, intensiveDays, parseDay } from '#lib/planner.js';
	import { saved } from '#lib/persisted.svelte.js';
	import { rememberHeight } from '#lib/reserved-height.js';
	import { schedule } from '#lib/schedule.svelte.js';

	let { course }: { course: Course } = $props();

	const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

	let name = $derived(examName(course));
	let training = $derived(course.presentation?.trainingDays ?? intensiveDays);

	let bookmarked = $derived(favorites.has(course.slug));
	let learningDays = $derived(schedule.learningDays(course.slug));
	let exam = $derived(schedule.exam(course.slug));

	let examNote = $derived.by(() => {
		const day = exam && parseDay(exam);
		if (!day)
			return `Replaces the learning days with intensive training in the ${training === intensiveDays ? 'two weeks' : `${training} days`} before.`;
		const today = currentDay();
		if (day < today) return `This ${name} is over. Enter the next date when you know it.`;
		const start = day - training;
		return start > today
			? `Intensive training starts on ${formatLongDay(start)}.`
			: 'Intensive training is on. Exams close to each other take turns.';
	});
</script>

<Card.Root
	role="region"
	aria-label="Schedule"
	class={saved.ready ? undefined : 'in-[.is-bookmarked]:h-(--schedule-height)'}
	{@attach saved.ready && rememberHeight('schedule', { evenAfterInput: true })}
>
	<Card.Content class="grid gap-x-10 gap-y-6 sm:min-h-24 md:grid-cols-2">
		<!-- Until the bookmarks are loaded, app.html decides which one is visible. -->
		{#if !saved.ready || !bookmarked}
			<div
				class={[
					'flex flex-col items-center justify-center gap-3 text-center md:col-span-2',
					!saved.ready && 'in-[.is-bookmarked]:hidden'
				]}
			>
				<p class="text-muted-foreground">
					Bookmark this course to plan learning days and its {name}, and to see it on the home page.
				</p>
				<Button variant="outline" onclick={() => favorites.toggle(course.slug)}>
					<BookmarkIcon /> Bookmark {course.short}
				</Button>
			</div>
		{/if}
		{#if !saved.ready || bookmarked}
			<Field.Set class={['gap-2', !saved.ready && 'hidden in-[.is-bookmarked]:flex']}>
				<Field.Legend variant="label" class="mb-2">
					Learning days <GermanTerm term="Lerntage" />
				</Field.Legend>
				{#if saved.ready}
					<ToggleGroup.Root
						type="multiple"
						variant="outline"
						aria-label="Learning days"
						class="w-full max-w-sm"
						bind:value={
							() => learningDays.map(String),
							(days) => schedule.setLearningDays(course.slug, days.map(Number))
						}
					>
						{#each weekdays as name, index (name)}
							<ToggleGroup.Item
								value={String(index)}
								aria-label={name}
								class="min-w-0 flex-1 px-0 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
							>
								{name.slice(0, 2)}
							</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
				{:else}
					<Skeleton class="h-9 w-full max-w-sm" />
				{/if}
				<Field.Description>
					The course is highlighted on the home page on these days.
				</Field.Description>
			</Field.Set>

			<Field.Field class={['gap-2', !saved.ready && 'hidden in-[.is-bookmarked]:flex']}>
				<Field.Label for="exam-date" class="gap-1">
					{#if course.presentation}
						Presentation date <GermanTerm term="Präsentationstermin" />
					{:else}
						Exam date <GermanTerm term="Klausurtermin" />
					{/if}
				</Field.Label>
				{#if saved.ready}
					<div class="flex gap-2">
						<DateInput
							id="exam-date"
							value={exam}
							onchange={(date: string) => schedule.setExam(course.slug, date)}
							describedby="exam-note"
						/>
						{#if exam}
							<Button
								variant="ghost"
								size="icon"
								aria-label="Remove {name} date"
								title="Remove {name} date"
								onclick={() => schedule.setExam(course.slug, undefined)}
							>
								<XIcon />
							</Button>
						{/if}
					</div>
				{:else}
					<div><Skeleton class="h-9 w-47" /></div>
				{/if}
				<Field.Description id="exam-note" class={saved.ready ? undefined : 'invisible'}>
					{examNote}
				</Field.Description>
			</Field.Field>
		{/if}
	</Card.Content>
</Card.Root>
