import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { runnerImport } from 'vite';

/** Saved as known, so the kinds a test leaves out stay disabled. */
const allCidrKinds = [
	'prefix-to-mask',
	'mask-to-prefix',
	'host-count',
	'network-info',
	'address-range',
	'membership',
	'fit-hosts',
	'split',
	'allocate',
	'aggregate'
];

/** Clicks before that are lost, as the prerendered page has no scripts yet. */
const interactive = (page: Page) =>
	expect(page.locator('main [data-slot=skeleton]')).toHaveCount(0);

test('courses can be bookmarked for quick access', async ({ page }) => {
	await page.goto('/');
	const favorites = page.getByRole('navigation', { name: 'Bookmarked courses' });
	await expect(page.getByRole('link', { name: /rvs\// })).toBeVisible();
	await expect(favorites).toBeHidden();

	await interactive(page);
	await page.getByRole('button', { name: 'Bookmark RvS' }).click();
	await page.reload();
	await favorites.getByRole('link', { name: 'RvS' }).click();
	await expect(page).toHaveURL('/rvs');

	await page.getByRole('button', { name: 'Bookmark RvS' }).click();
	await expect(favorites).toBeHidden();
});

test('CIDR trainer: wrong answer, retry, next', async ({ page }) => {
	await page.addInitScript(
		(known) =>
			localStorage.setItem(
				'zzl:cidr-trainer:settings',
				JSON.stringify({ difficulty: 'easy', kinds: ['mask-to-prefix'], known: known })
			),
		allCidrKinds
	);
	await page.goto('/rvs');
	await page.getByRole('link', { name: /cidr-trainer/ }).click();

	const answer = page.getByLabel(/Prefix length/);
	const score = page.getByRole('listitem').filter({ hasText: 'Subnet mask → prefix' });
	await expect(answer).toBeFocused();

	await answer.fill('abc');
	await answer.press('Enter');
	await expect(page.getByText('Enter a prefix length from /0 to /32.')).toBeVisible();
	await expect(score).toContainText('Not started');

	await answer.fill('/1');
	await answer.press('Enter');
	await expect(page.getByText('Not quite')).toBeVisible();
	await expect(score).toContainText('0 correct, 1 failed');
	await expect(score).toContainText('Needs practice');

	const mask = await page.getByText(/^255\.\d+\.\d+\.0$/).innerText();
	await answer.fill(`/${mask.split('255').length * 8 - 8}`);
	await answer.press('Enter');
	await expect(page.locator('form').getByText('Correct')).toBeVisible();
	await expect(score).toContainText('0 correct, 1 failed');

	const next = page.getByRole('button', { name: 'Next exercise' });
	await expect(next).toBeFocused();
	await next.press('Enter');
	await expect(answer).toBeFocused();
	await expect(answer).toHaveValue('');
});

test('yes/no exercises work with the keyboard', async ({ page }) => {
	await page.addInitScript(
		(known) =>
			localStorage.setItem(
				'zzl:cidr-trainer:settings',
				JSON.stringify({ kinds: ['membership'], known: known })
			),
		allCidrKinds
	);
	await page.goto('/rvs/cidr-trainer');
	const yes = page.getByRole('radio', { name: 'yes' });
	await expect(yes).toBeFocused();
	await expect(yes).not.toBeChecked();
	await page.keyboard.press('Enter');
	await expect(page.getByText('Choose yes or no.')).toBeVisible();
	await page.keyboard.press('Space');
	await expect(yes).toBeChecked();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Next exercise' })).toBeFocused();
	await expect(page.getByLabel('Correct answer')).toHaveCount(1);
});

test('difficulty stays selected when clicked again', async ({ page }) => {
	await page.goto('/rvs/cidr-trainer');
	const hard = page.getByRole('radio', { name: 'hard' });
	await hard.click();
	await hard.click();
	await expect(hard).toBeChecked();
});

test('the trainer fits on a phone', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 800 });
	await page.goto('/rvs/cidr-trainer');
	await page.getByRole('button', { name: 'Octet cheat sheet' }).click();
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(page.getByRole('columnheader', { name: 'Mask octet' })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test('progress survives export, data loss and import', async ({ page }) => {
	await page.goto('/rvs/cidr-trainer');
	const failed = page.locator('dl > div').filter({ hasText: 'Failed' }).getByRole('definition');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(failed).toHaveText('1');

	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export' }).click();
	const download = await downloading;
	expect(download.suggestedFilename()).toMatch(/^zufaulzumlernen-.*\.json$/);

	await page.evaluate(() => localStorage.clear());
	await page.reload();
	await expect(failed).toHaveText('0');

	await page.locator('input[type=file]').setInputFiles(await download.path());
	await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).click();
	await expect(page.getByText('Progress imported')).toBeVisible();
	await expect(failed).toHaveText('1');

	await page.locator('input[type=file]').setInputFiles({
		name: 'other.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{}')
	});
	await expect(page.getByText('other.json is not a zufaulzumlernen export')).toBeVisible();
	await expect(failed).toHaveText('1');
});

test('home page shows recently used tools with their metrics', async ({ page }) => {
	await page.goto('/');
	const recent = page.getByRole('region', { name: 'Recently used' });
	await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
	await expect(recent).toBeHidden();

	// Hovering preloads the tool page, which must not count as using the tool.
	await page.goto('/rvs');
	await page.getByRole('link', { name: /cidr-trainer/ }).hover();
	await page.waitForLoadState('networkidle');
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
	await expect(recent).toBeHidden();

	await page.goto('/rvs/cidr-trainer');
	await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
	await expect(recent).toBeHidden();

	await page.goto('/rvs/cidr-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(recent.getByRole('link')).toHaveCount(1);
	await expect(recent).toContainText('just now');
	await expect(recent).toContainText(/Failed\s*1/);
	await expect(recent).toContainText(/Accuracy\s*0%/);
	await expect(recent).toContainText(/Day streak\s*1/);
	await expect(recent.getByRole('listitem').filter({ hasText: /\S\s+Easy\s*$/ })).toHaveCount(1);
});

test('color mode can be light, dark or follow the system', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/');
	const html = page.locator('html');
	const choose = async (name: string) => {
		await page.getByRole('button', { name: 'Color mode' }).click();
		await page.getByRole('menuitemradio', { name }).click();
	};
	await expect(html).not.toHaveClass(/dark/);
	await interactive(page);

	await choose('Dark');
	await expect(html).toHaveClass(/dark/);
	await page.reload();
	await expect(html).toHaveClass(/dark/);

	await choose('System');
	await expect(html).not.toHaveClass(/dark/);
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(html).toHaveClass(/dark/);
});

test('time tracking is off by default and records correct first attempts', async ({ page }) => {
	await page.clock.install();
	await page.goto('/');
	await page.evaluate(
		(known) =>
			localStorage.setItem(
				'zzl:cidr-trainer:settings',
				JSON.stringify({ difficulty: 'easy', kinds: ['mask-to-prefix'], known: known })
			),
		allCidrKinds
	);
	await page.goto('/rvs/cidr-trainer');
	const timer = page.getByRole('timer');
	const answer = page.getByLabel(/Prefix length/);
	const solve = async () => {
		const mask = await page.getByText(/^255\.\d+\.\d+\.0$/).innerText();
		await answer.fill(`/${mask.split('255').length * 8 - 8}`);
		await answer.press('Enter');
	};
	await expect(answer).toBeVisible();
	await expect(timer).toBeHidden();

	// There may have been pauses, so this time isn't saved.
	const recent = page.getByRole('region', { name: 'Recently used' });
	await page.clock.runFor(60_000);
	await solve();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(recent).toContainText('1 correct, 0 failed');
	await expect(recent).not.toContainText(/median time/i);
	await page.goto('/rvs/cidr-trainer');
	await page.getByRole('switch', { name: 'Track time' }).click();

	await page.clock.runFor(42_000);
	await expect(timer).toContainText('0:42 / 0:15');
	await solve();
	await expect(page.getByText('Solved in 0:42, over the 0:15 target.')).toBeVisible();

	await page.getByRole('button', { name: 'Next exercise' }).click();
	await page.clock.runFor(8_000);
	await solve();
	await expect(page.getByText('Solved in 0:08.')).toBeVisible();

	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(recent).toContainText(/Median time\s*0:25/);
	await expect(recent).toContainText('2 correct, 1 slow, 0 failed, median time 0:25');

	// Without the switch, the saved times are still shown, but there are no new ones.
	await page.goto('/rvs/cidr-trainer');
	await page.getByRole('switch', { name: 'Track time' }).click();
	await page.clock.runFor(90_000);
	await solve();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(recent).toContainText('3 correct, 1 slow, 0 failed, median time 0:25');
});

test('the quest about speed brings its own timer', async ({ page }) => {
	await bookmarkRvs(page);
	await page.goto('/');
	await expect(page.getByRole('list', { name: 'Quests' }).getByRole('listitem')).toHaveCount(6);
	await page.evaluate((known) => {
		const stored = JSON.parse(localStorage.getItem('zzl:quests')!) as { items: unknown[] };
		stored.items[0] = { type: 'quick', tool: 'cidr-trainer', count: 14, done: false };
		localStorage.setItem('zzl:quests', JSON.stringify(stored));
		localStorage.setItem(
			'zzl:cidr-trainer:settings',
			JSON.stringify({ difficulty: 'easy', kinds: ['mask-to-prefix'], known })
		);
	}, allCidrKinds);
	await page.goto('/rvs/cidr-trainer?quest=1');
	await expect(page.getByRole('switch', { name: 'Track time' })).not.toBeChecked();
	const timer = page.getByRole('timer');
	await expect(timer).toBeVisible();
	const mask = await page.getByText(/^255\.\d+\.\d+\.0$/).innerText();
	await page.getByLabel(/Prefix length/).fill(`/${mask.split('255').length * 8 - 8}`);
	await page.getByLabel(/Prefix length/).press('Enter');
	await expect(page.getByText('Quest done: Beat the clock')).toBeVisible();
	await page.getByRole('button', { name: 'Next exercise' }).click();
	await expect(timer).toBeHidden();
});

test('unknown paths show an error', async ({ page }) => {
	await page.goto('/rvs/nope');
	await expect(page.getByRole('heading', { name: 'No such file or directory' })).toBeVisible();
});

test('DNS resolution: draw the arrows of a query', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:dns-resolution:settings',
			JSON.stringify({
				difficulty: 'easy',
				kinds: ['iterative'],
				known: ['iterative', 'recursive', 'basics', 'records']
			})
		)
	);
	await page.goto('/rvs/dns-resolution');
	const click = (name: string) => page.getByRole('button', { name }).click();
	const check = () => page.getByRole('button', { name: 'Check' }).click();

	await check();
	await expect(page.getByText('Draw at least one arrow')).toBeVisible();

	for (const host of ['Requesting host', 'Local DNS', 'TLD DNS']) await click(host);
	await check();
	await expect(page.getByText('Arrow 2 goes to the wrong host.')).toBeVisible();

	await click('Undo');
	for (const host of ['Root DNS', 'Local DNS', 'TLD DNS', 'Local DNS', 'Authoritative DNS'])
		await click(host);
	for (const host of ['Local DNS', 'Requesting host']) await click(host);
	await expect(page.getByRole('list', { name: 'Arrows' }).getByRole('listitem')).toHaveCount(8);
	await check();
	await expect(page.getByRole('status')).toContainText('Solved');
});

test('table exercises: blanks are not an attempt, solutions fill every field', async ({ page }) => {
	const failed = page.locator('dl > div').filter({ hasText: 'Failed' }).getByRole('definition');
	for (const tool of ['tcp-trainer', 'hamming-trainer', 'distance-vector']) {
		await page.goto(`/rvs/${tool}`);
		await page.getByRole('button', { name: 'Check' }).click();
		await expect(page.getByRole('button', { name: 'Show solution' })).toBeVisible();
		await expect(failed).toHaveText('0');
		await page.getByRole('button', { name: 'Show solution' }).click();
		const answer = page.getByText(/^Answer:/).or(page.getByLabel('Correct answer'));
		await expect(answer.first()).toBeAttached();
		await expect(page.getByRole('button', { name: 'Next exercise' })).toBeFocused();
		await expect(failed).toHaveText('1');
	}
});

test('new exercise kinds are enabled for settings saved before they existed', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:cidr-trainer:settings',
			JSON.stringify({ difficulty: 'hard', kinds: ['split'] })
		)
	);
	await page.goto('/rvs/cidr-trainer');
	await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(3);
	await expect(page.getByRole('checkbox', { name: 'Assign address ranges' })).toBeChecked();
	await expect(page.getByRole('checkbox', { name: 'Usable hosts' })).not.toBeChecked();
});

test('recently used tools slide, and course entries show their stats', async ({ page }) => {
	await page.goto('/rvs/hamming-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	for (const tool of ['tcp-trainer', 'distance-vector', 'cidr-trainer']) {
		await page.goto(`/rvs/${tool}`);
		await page.getByRole('button', { name: 'Show solution' }).click();
	}

	await page.goto('/rvs');
	const entry = (name: RegExp) => page.getByRole('listitem').filter({ hasText: name });
	await expect(entry(/hamming-trainer/)).toContainText(/Accuracy\s*0%\s*Attempts\s*1/);
	await expect(entry(/http-quiz/)).toContainText('No attempts yet');

	await page.goto('/');
	const recent = page.getByRole('region', { name: 'Recently used' });
	const oldest = recent.getByRole('link', { name: 'Hamming code' });
	const next = recent.getByRole('button', { name: 'Next slide' });
	// The cards are below the courses of today.
	await recent.evaluate((section) => section.scrollIntoView());
	await expect(oldest).not.toBeInViewport();
	await next.click();
	await expect(oldest).toBeInViewport({ ratio: 0.9 });
	await expect(next).toBeDisabled();
	await recent.getByRole('button', { name: 'Previous slide' }).click();
	await expect(oldest).not.toBeInViewport();

	// Dragging moves the cards without opening the one under the pointer.
	const box = (await recent.getByRole('link').nth(1).boundingBox())!;
	await page.mouse.move(box.x + 280, box.y + 60);
	await page.mouse.down();
	await page.mouse.move(box.x, box.y + 60, { steps: 10 });
	await page.mouse.up();
	await expect(oldest).toBeInViewport({ ratio: 0.9 });
	await expect(page).toHaveURL('/');
});

test('quizzes show the right option after a single try', async ({ page }) => {
	await page.goto('/rvs/encryption-quiz?topic=keys&level=easy');
	const options = page.getByRole('radiogroup').getByRole('radio');
	const next = page.getByRole('button', { name: 'Next exercise' });
	// Some questions of this topic have several answers.
	await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
	while (!(await options.count())) {
		await page.getByRole('button', { name: 'Show solution' }).click();
		await next.click();
	}
	await expect(options).toHaveCount(4);
	await expect(page.getByText('Single choice: select one answer.')).toBeVisible();
	await page.getByRole('button', { name: 'Check' }).click();
	await expect(page.getByText('Choose an answer.')).toBeVisible();

	await options.first().click();
	await page.keyboard.press('Enter');
	await expect(page.getByLabel('Correct answer')).toHaveCount(1);
	await expect(next).toBeFocused();
});

test('a table can be filled in with the help of a drawn graph', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:shortest-paths:settings',
			JSON.stringify({
				difficulty: 'easy',
				kinds: ['dijkstra'],
				known: ['path', 'failure', 'dijkstra', 'read-table', 'forwarding', 'ideas']
			})
		)
	);
	await page.goto('/rvs/shortest-paths');
	await expect(page.locator('form figure svg')).toBeVisible();

	// The links between the routers are also available as text.
	const links = await page.locator('form figcaption').innerText();
	const start = (await page.getByText(/Run Dijkstra’s algorithm from/).innerText()).match(
		/from ([A-Z])\./
	)![1];
	for (const input of await page.getByRole('textbox', { name: /Step 0, way to/ }).all()) {
		const target = (await input.getAttribute('aria-label'))!.slice(-1);
		const cost = new RegExp(`(?:${start} to ${target}|${target} to ${start}), cost (\\d+)`).exec(
			links
		)?.[1];
		await input.fill(cost ? `${cost}${start.toLowerCase()}` : 'inf');
	}
	await page.getByRole('button', { name: 'Show solution' }).click();
	for (const input of await page.getByRole('textbox', { name: /Step 0, way to/ }).all())
		await expect(input).not.toHaveAttribute('aria-invalid');
});

test('the window graph shows exact values', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:congestion-control:settings',
			JSON.stringify({
				kinds: ['graph'],
				known: ['graph', 'next', 'ideas', 'fairness', 'evolution']
			})
		)
	);
	await page.goto('/rvs/congestion-control');
	const chart = page.locator('form figure');
	await chart.locator('svg').hover({ position: { x: 45, y: 100 } });
	await expect(chart).toContainText('Round 1: 1 segment');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(chart.last().getByText('SS', { exact: true }).first()).toBeVisible();
});

test('multiple choice questions need every correct option', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:ip-services:settings',
			JSON.stringify({
				difficulty: 'hard',
				kinds: ['nat'],
				known: ['ipv6', 'dhcp', 'nat', 'notation', 'transition', 'icmp']
			})
		)
	);
	await page.goto('/rvs/ip-services');
	const group = page.locator('form').getByRole('group', { name: 'Answer' });
	const next = page.getByRole('button', { name: 'Next exercise' });
	// The other questions of this topic have a single answer.
	while (!(await group.isVisible())) {
		await page.getByRole('button', { name: 'Show solution' }).click();
		await next.click();
	}
	await page.getByRole('button', { name: 'Check' }).click();
	await expect(page.getByText('Select at least one answer.')).toBeVisible();

	const option = (name: RegExp) => group.getByRole('checkbox', { name });
	await option(/reached from outside/).click();
	await option(/own public address/).click();
	await option(/own public address/).press('Enter');
	await expect(group.getByText('Missed')).toHaveCount(2);
	await expect(group.getByLabel('Correct answer')).toHaveCount(3);
	await expect(group.getByLabel('Wrong answer')).toHaveCount(1);
	await expect(next).toBeFocused();
});

/** Courses are only planned and suggested if they are bookmarked. */
const bookmarkRvs = (page: Page) =>
	page.addInitScript(() => localStorage.setItem('zzl:favorite-courses', '["rvs"]'));

test('learning days and exams decide what is up today', async ({ page }) => {
	// A Wednesday
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await page.goto('/');
	const today = page.getByRole('region', { name: 'Today' });
	await expect(page.getByRole('button', { name: 'Bookmark RvS' })).toBeVisible();
	await expect(today).toBeHidden();

	await page.goto('/rvs');
	await expect(page.getByRole('button', { name: 'Wednesday' })).toBeHidden();
	const scheduleBox = page.getByRole('region', { name: 'Schedule' });
	await scheduleBox.getByRole('button', { name: 'Bookmark RvS' }).click();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(today).toContainText('Wednesday, 06. January 2027');
	await expect(today).toContainText('Nothing planned');
	await expect(today).toContainText(/0% mastered/);
	await expect(today.getByRole('list', { name: 'Planned days' })).toBeHidden();

	await today.getByRole('link', { name: 'Rechnernetze und verteilte Systeme' }).click();
	await page.getByRole('button', { name: 'Wednesday' }).click();
	await page.getByRole('link', { name: 'All courses' }).click();
	await expect(today).toContainText('Learning day');
	const days = today.getByRole('list', { name: 'Planned days' }).locator('> li');
	// Monday to Sunday, not starting today
	await expect(days).toHaveCount(7);
	await expect(days.first()).toContainText(/Monday\s*4/);
	await expect(days.nth(2)).toHaveAttribute('aria-current', 'date');
	await expect(days.filter({ hasText: 'RvS' })).toHaveCount(1);

	await page.goto('/rvs');
	const exam = page.getByLabel(/Exam date/);
	await exam.fill('30.02.2027');
	await exam.press('Enter');
	await expect(page.getByText('Enter an existing day')).toBeVisible();
	await exam.fill('25.1.2027');
	await exam.press('Enter');
	await expect(exam).toHaveValue('25.01.2027');
	await expect(
		page.getByText('Intensive training starts on Monday, 11. January 2027.')
	).toBeVisible();
	await page.goto('/');
	await expect(today).toContainText('Learning day · Exam in 19 days');
	const moreWeeks = page.getByRole('button', { name: 'Show the next weeks' });
	await moreWeeks.click();
	await expect(days).toHaveCount(28);
	// Two learning days, and the training from 11 to 25 January
	await expect(days.filter({ hasText: 'RvS' })).toHaveCount(17);
	await moreWeeks.click();
	await expect(days).toHaveCount(7);

	await page.clock.setFixedTime(new Date(2027, 0, 24, 10));
	await page.reload();
	await expect(today).toContainText('Exam tomorrow');
	// It is Sunday, so the exam is in the next week.
	await moreWeeks.click();
	await expect(days.nth(7).getByLabel('Exam')).toBeVisible();

	await page.goto('/rvs');
	await page.getByRole('button', { name: 'Open calendar' }).click();
	await page.getByRole('button', { name: /27 January 2027/ }).click();
	await expect(exam).toHaveValue('27.01.2027');
	await page.getByRole('button', { name: 'Remove exam date' }).click();
	await page.goto('/');
	await expect(today).toContainText('Nothing planned');
});

test('today lists failed topics first', async ({ page }) => {
	await bookmarkRvs(page);
	await page.goto('/rvs/hamming-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.goto('/');
	const rows = page
		.getByRole('group', { name: 'Rechnernetze und verteilte Systeme' })
		.getByRole('listitem');
	await expect(rows.first()).toContainText('Hamming code');
	await expect(rows.first()).toContainText('Easy');
	await expect(rows.nth(1)).toContainText(/Hamming code\s*11\s+topics left/);
});

test('course pages sum up the progress of all tools', async ({ page }) => {
	await page.goto('/rvs/hamming-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.getByRole('link', { name: 'Back to Rechnernetze und verteilte Systeme' }).click();
	const overview = page.getByRole('region', { name: 'Progress' });
	await expect(overview).toContainText(/In progress\s*1\s*\(<1%\)/);
	await expect(overview).toContainText(/Attempts\s*1/);
	await expect(
		overview.getByRole('listitem').filter({ hasText: 'Easy' }).getByRole('link')
	).toHaveAttribute('href', /hamming-trainer/);
});

test('pages are prerendered and keep their layout while loading', async ({ page, request }) => {
	const html = await (await request.get('/rvs')).text();
	expect(html).toContain('Rechnernetze und verteilte Systeme</h1>');
	expect(html).toContain('learn.leox.dev');

	const problems: string[] = [];
	page.on('console', (message) => {
		const isExpected = message.text().startsWith('Service Worker registration blocked');
		if (['warning', 'error'].includes(message.type()) && !isExpected) problems.push(message.text());
	});
	page.on('pageerror', (error) => problems.push(error.message));
	await bookmarkRvs(page);
	for (const path of [
		'/',
		'/rvs',
		'/rvs/tcp-trainer',
		'/rvs/boss',
		'/rvs/exam',
		'/achievements',
		'/run',
		'/review'
	]) {
		await page.goto(path);
		await expect(page.getByRole('link', { name: 'RvS', exact: true })).toBeVisible();
		const shift = await page.evaluate(
			() =>
				new Promise<number>((resolve) => {
					let total = 0;
					new PerformanceObserver((list) => {
						for (const entry of list.getEntries())
							total += (entry as PerformanceEntry & { value: number }).value;
					}).observe({ type: 'layout-shift', buffered: true });
					setTimeout(() => resolve(total), 300);
				})
		);
		expect(shift, path).toBeLessThan(0.001);
	}
	expect(problems).toEqual([]);
});

for (const width of [375, 768, 1280])
	test(`nothing moves when skeletons are replaced at ${width}px`, async ({ page }) => {
		test.slow();
		await page.addInitScript(() => {
			const exam = new Date(Date.now() + 8 * 864e5).toLocaleDateString('sv');
			localStorage.setItem('zzl:favorite-courses', '["rvs"]');
			localStorage.setItem(
				'zzl:schedule',
				JSON.stringify({ learningDays: { rvs: [0, 2, 4] }, exams: { rvs: exam } })
			);
		});
		/** Where all visible texts, buttons and cards are. */
		const positions = () =>
			page.evaluate(async () => {
				await document.fonts.ready;
				const found: { name: string; x: number; y: number }[] = [];
				const add = (name: string, { x, y, width }: DOMRect) => {
					if (width) found.push({ name, x, y: y + scrollY });
				};
				const visible = (element: Element) => element.checkVisibility({ visibilityProperty: true });
				const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
				while (texts.nextNode()) {
					const text = texts.currentNode;
					const name = text.textContent?.trim();
					if (!name || !text.parentElement || !visible(text.parentElement)) continue;
					const range = document.createRange();
					range.selectNodeContents(text);
					add(name, range.getBoundingClientRect());
				}
				for (const element of document.querySelectorAll(
					'[data-slot=card], [data-slot=button], main hr, footer'
				))
					if (visible(element)) add(`<${element.tagName}>`, element.getBoundingClientRect());
				return found;
			});
		const scripts = /\/_app\/.*\.js/;

		await page.setViewportSize({ width, height: 900 });
		for (const path of [
			'/',
			'/rvs',
			'/rvs/network-basics',
			'/rvs/cidr-trainer',
			'/iuf',
			'/iuf/loan-trainer',
			'/iuf/npv-trainer',
			'/rvs/exam',
			'/rvs/boss',
			'/achievements',
			'/run',
			'/review'
		]) {
			// Again if a font was late, as the system's font has other sizes.
			await expect(async () => {
				// The first visit remembers the heights.
				await page.goto(path);
				await expect(page.locator('main [data-slot=skeleton]')).toHaveCount(0);
				await page.waitForTimeout(100);
				await page.route(scripts, (route) => route.abort());
				await page.reload();
				await expect(page.locator('main [data-slot=skeleton]').first()).toBeAttached();
				const skeleton = await positions();
				await page.unroute(scripts);
				await page.reload();
				await expect(page.locator('main [data-slot=skeleton]')).toHaveCount(0);
				const loaded = await positions();

				expect(skeleton.length).toBeGreaterThan(5);
				const moved = skeleton.filter(({ name, x, y }) => {
					const same = loaded.filter((part) => part.name === name);
					return (
						same.length > 0 &&
						!same.some((part) => Math.abs(part.x - x) < 0.5 && Math.abs(part.y - y) < 0.5)
					);
				});
				expect(moved, `${path} at ${width}px`).toEqual([]);
			}).toPass({ timeout: 15_000 });
		}
	});

test('an exercise without an answer comes back after a reload', async ({ page }) => {
	await page.goto('/rvs/network-basics');
	const question = page.locator('form [data-slot=card-title]');
	const text = (await question.textContent()) ?? '';
	for (let reloads = 0; reloads < 3; reloads++) {
		await page.reload();
		await expect(question).toHaveText(text);
	}
	// Once it is answered, it is not asked again right away.
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.reload();
	await expect(page.getByRole('button', { name: 'Show solution' })).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem('zzl-private:network-basics:open'))
	).toContain('seed');
});

test('tall exercises start at the question on phones', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:distance-vector:settings',
			JSON.stringify({
				kinds: ['one-router'],
				known: ['one-router', 'all-routers', 'bellman-ford', 'ideas']
			})
		)
	);
	await page.setViewportSize({ width: 375, height: 500 });
	await page.goto('/rvs/distance-vector');
	const question = page.locator('form [data-slot=card-title]');
	await expect(page.locator('form input').first()).toBeFocused();
	expect(await page.evaluate(() => scrollY)).toBe(0);

	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.getByRole('button', { name: 'Next exercise' }).click();
	await expect(page.locator('form input').first()).toBeFocused();
	await expect(question).toBeInViewport();
});

test('topics are mastered with flawless sets on three days, and fade without practice', async ({
	page
}) => {
	// Only one kind, saved by a version without tiers.
	await page.addInitScript(() => {
		if (localStorage.getItem('zzl:cidr-trainer:progress')) return;
		localStorage.setItem(
			'zzl:cidr-trainer:progress',
			JSON.stringify({
				scores: { 'prefix-to-mask': { correct: 2, slow: 0, failed: 0 } },
				recent: { easy: { 'prefix-to-mask': [true, true] } },
				days: { '2027-01-05': { correct: 2, slow: 0, failed: 0, times: [] } }
			})
		);
	});
	const overview = page.getByRole('region', { name: 'Progress', exact: true });
	const sidebar = page.getByRole('complementary', { name: 'Settings and progress' });
	const item = sidebar.getByRole('listitem').filter({ hasText: 'Prefix → subnet mask' });

	const answer = async (correct: boolean) => {
		const prefix = Number((await page.locator('form').innerText()).match(/\/(\d+)/)![1]);
		const mask = [0, 8, 16, 24].map((start) => {
			const ones = Math.min(8, Math.max(0, prefix - start));
			return 256 - 2 ** (8 - ones);
		});
		const field = page.locator('form input');
		await field.fill(
			correct ? mask.join('.') : mask.join('.') === '255.0.0.0' ? '255.255.0.0' : '255.0.0.0'
		);
		await field.press('Enter');
		if (!correct) await page.getByRole('button', { name: 'Show solution' }).click();
		await page.getByRole('button', { name: 'Next exercise' }).click();
	};

	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await page.goto('/rvs/cidr-trainer');
	await expect(item).toContainText('In progress');
	await expect(item).toContainText('2 of 3 correct answers for solid');
	const others = sidebar.getByRole('listitem').filter({ hasNotText: 'Prefix → subnet mask' });
	for (const other of await others.all()) await other.getByRole('checkbox').click();

	for (let i = 0; i < 3; i++) await answer(true);
	await expect(item).toContainText('Solid');
	await expect(item).toContainText('day 1 of 3 done, continue tomorrow');
	await page.clock.setFixedTime(new Date(2027, 0, 7, 10));
	await page.reload();
	for (let i = 0; i < 3; i++) await answer(true);
	await expect(item).toContainText('day 2 of 3 done, continue tomorrow');
	await page.clock.setFixedTime(new Date(2027, 0, 8, 10));
	await page.reload();
	await answer(true);
	await expect(item).toContainText('Flawless set: 1 of 3 today');
	for (let i = 0; i < 2; i++) await answer(true);
	await expect(item).toContainText('Mastered');
	await answer(false);
	await expect(item).toContainText('Solid');
	for (let i = 0; i < 3; i++) await answer(true);
	await expect(item).toContainText('Mastered');

	await page.goto('/rvs');
	await expect(overview).toContainText(/Mastered\s*1\s.*Solid\s*0\s.*In progress\s*0\s/s);
	await page.clock.setFixedTime(new Date(2027, 0, 20, 10));
	await page.reload();
	await expect(overview).toContainText(/Mastered\s*0\s.*Solid\s*1\s.*In progress\s*0\s/s);
	await page.clock.setFixedTime(new Date(2027, 5, 20, 10));
	await page.reload();
	await expect(overview).toContainText(/Solid\s*0\s.*In progress\s*0\s.*Not started\s*390\s/s);
	// The attempts themselves are never lost.
	await expect(overview).toContainText(/Attempts\s*15/);
});

test('the dice open a tool of the course of today', async ({ page }) => {
	await bookmarkRvs(page);
	await page.goto('/');
	await page.getByRole('button', { name: 'Open a random tool' }).click();
	await expect(page).toHaveURL(/\/rvs\/[a-z-]+$/);
	await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
});

test('the course page opens a random tool, also without a bookmark', async ({ page }) => {
	await page.goto('/rvs');
	await page.getByRole('button', { name: 'Open a random tool' }).click();
	await expect(page).toHaveURL(/\/rvs\/[a-z-]+$/);
	await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
});

test('daily goal, streak and tiers are celebrated, and missed days cost the streak', async ({
	page
}) => {
	await bookmarkRvs(page);
	// Every day is a learning day. Progress was saved before there was a daily goal.
	await page.addInitScript((known) => {
		if (localStorage.getItem('zzl:schedule')) return;
		localStorage.setItem(
			'zzl:schedule',
			JSON.stringify({ learningDays: { rvs: [0, 1, 2, 3, 4, 5, 6] }, exams: {} })
		);
		const day = (correct: number) => ({ correct, slow: 0, failed: 0, times: [] });
		localStorage.setItem(
			'zzl:hamming-trainer:progress',
			JSON.stringify({
				scores: { encode: { correct: 99, slow: 0, failed: 0 } },
				days: { '2027-01-04': day(30), '2027-01-05': day(40), '2027-01-06': day(29) }
			})
		);
		localStorage.setItem(
			'zzl:cidr-trainer:settings',
			JSON.stringify({ difficulty: 'easy', kinds: ['prefix-to-mask'], known })
		);
	}, allCidrKinds);
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await page.goto('/');
	const goal = page.getByRole('group', { name: 'Daily goal' });
	await expect(goal).toContainText(/29\s*of 60/);
	await expect(goal).toContainText('1 more to keep the streak');
	await expect(goal).toContainText('2 learning days in a row');
	await expect(goal.getByRole('list', { name: 'Quests' }).getByRole('listitem')).toHaveCount(6);

	await page.goto('/rvs/cidr-trainer');
	await expect(goal).toContainText(/29\/60/);
	const toasts = page.getByRole('region', { name: /Notifications/ });
	const solve = async () => {
		const prefix = Number((await page.locator('form').innerText()).match(/\/(\d+)/)![1]);
		const mask = [0, 8, 16, 24].map(
			(start) => 256 - 2 ** (8 - Math.min(8, Math.max(0, prefix - start)))
		);
		await page.locator('form input').fill(mask.join('.'));
		await page.locator('form input').press('Enter');
		await page.getByRole('button', { name: 'Next exercise' }).click();
	};
	await solve();
	await expect(toasts).toContainText('3 learning days in a row');
	await solve();
	await solve();
	await expect(toasts).toContainText('Prefix → subnet mask is solid');
	await expect(toasts).toContainText('1 of 390 topics solid or better');
	await expect(goal).toContainText(/32\/60/);
	for (let i = 0; i < 28; i++) await solve();
	await expect(toasts).toContainText('Daily goal reached');

	await page.clock.setFixedTime(new Date(2027, 0, 7, 10));
	await page.goto('/');
	await expect(goal).toContainText('3 learning days in a row');
	await expect(goal).toContainText(/0\s*of 60/);
	await expect(page.getByLabel('Minimum goal reached', { exact: true })).toHaveCount(3);
	await page.clock.setFixedTime(new Date(2027, 0, 8, 10));
	await page.reload();
	await expect(goal).toContainText('0 learning days in a row');
	await expect(goal).toContainText('Longest: 3');
});

test('quests stay the same all day, and only ask for their topic', async ({ page }) => {
	await bookmarkRvs(page);
	await page.goto('/');
	const quests = page.getByRole('list', { name: 'Quests' }).getByRole('listitem');
	await expect(quests).toHaveCount(6);
	const texts = await quests.allInnerTexts();
	await page.reload();
	await expect(quests).toHaveCount(6);
	expect(await quests.allInnerTexts()).toEqual(texts);

	// A quest with a known solution
	await page.evaluate(() => {
		const quests = JSON.parse(localStorage.getItem('zzl:quests')!) as { items: unknown[] };
		const topic = {
			tool: 'cidr-trainer',
			kind: 'prefix-to-mask',
			name: 'Prefix → subnet mask',
			difficulty: 'medium'
		};
		quests.items = [
			{ type: 'row', count: 0, done: false },
			{ type: 'flawless', topic, count: 0, done: false },
			{ type: 'focus', tool: 'cidr-trainer', count: 0, done: false }
		];
		localStorage.setItem('zzl:quests', JSON.stringify(quests));
	});
	await page.reload();
	await quests.nth(1).getByRole('link').click();
	const banner = page.getByRole('region', { name: 'Quest', exact: true });
	await expect(banner).toContainText('Finish a flawless set: Prefix → subnet mask');
	for (let i = 0; i < 3; i++) {
		await expect(banner).toContainText(`${i} of 3 without a mistake`);
		const prefix = Number((await page.locator('form').innerText()).match(/\/(\d+)/)![1]);
		const mask = [0, 8, 16, 24].map(
			(start) => 256 - 2 ** (8 - Math.min(8, Math.max(0, prefix - start)))
		);
		await page.locator('form input').fill(mask.join('.'));
		await page.locator('form input').press('Enter');
		await page.getByRole('button', { name: 'Next exercise' }).click();
	}
	await expect(banner).toContainText('Done.');
	await expect(page.getByText('Quest done: Finish a flawless set')).toBeVisible();
	await banner.getByRole('button', { name: 'Close' }).click();
	await expect(banner).toBeHidden();
	await page.goto('/');
	await expect(quests.nth(1)).toContainText('Done');
	await expect(quests.nth(0)).toContainText('3 of 15 correct in a row');
	await expect(quests.nth(0)).not.toContainText('Done');
	await expect(quests.nth(2)).toContainText('CIDR & subnet trainer: 3 of 20 exercises');
});

test('achievements earn stars, which unlock ring styles', async ({ page }) => {
	await bookmarkRvs(page);
	await page.addInitScript(() => {
		if (localStorage.getItem('zzl:hamming-trainer:progress')) return;
		localStorage.setItem(
			'zzl:hamming-trainer:progress',
			JSON.stringify({ scores: { encode: { correct: 999, slow: 0, failed: 0 } }, streak: 149 })
		);
		localStorage.setItem('zzl:achievements', JSON.stringify({ stats: { row: 2, bestRow: 32 } }));
	});
	await page.goto('/');
	const link = page.getByRole('link', { name: 'Achievements', exact: true });
	await expect(link).toContainText('New ones');
	await link.click();
	const card = (name: string) =>
		page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
	// 250 exercises, and 30 in a row: 10 and 10 + 25 stars
	const stars = page.getByRole('region', { name: 'Stars' });
	await expect(stars).toContainText(/45\s*stars/);
	await expect(card('Workhorse')).toContainText('999 of 1,000');
	// The run of a single tool doesn't count, as it ignores mistakes in the others.
	await expect(card('Sharpshooter')).toContainText('32 of 60');
	await expect(card('Sharpshooter')).toContainText('Now: 2 in a row');
	await expect(card('Workhorse')).toContainText('New');
	await expect(link).not.toContainText('New ones');
	await expect(stars).toContainText('Teal, 1 of 16 unlocked');
	await expect(stars.getByRole('radio')).toHaveCount(0);
	await stars.getByRole('button', { name: 'Show styles' }).click();
	await expect(stars.getByRole('radio')).toHaveCount(16);
	await expect(stars.getByRole('radio', { name: /Ocean, unlocked with 100/ })).toBeDisabled();

	// Any answer is the 1000th exercise, and the first one of an explored topic.
	await page.goto('/rvs/hamming-trainer');
	await expect(page.getByRole('group', { name: 'Daily goal' })).toContainText('/60');
	await page.getByRole('button', { name: 'Show solution' }).click();
	const toasts = page.getByRole('region', { name: /Notifications/ });
	await expect(toasts).toContainText('Workhorse');
	await expect(toasts).toContainText('1,000 exercises finished, +25 stars');

	await page.evaluate(() => {
		const key = 'zzl:achievements';
		const stored = JSON.parse(localStorage.getItem(key)!) as { earned: Record<string, number> };
		stored.earned.mastered = 4;
		localStorage.setItem(key, JSON.stringify(stored));
	});
	await page.goto('/achievements');
	await expect(card('Sharpshooter')).toContainText('32 of 60');
	await expect(card('Sharpshooter')).toContainText('Now: 0 in a row');
	await expect(card('Marathon')).toContainText('Today: 1');
	await stars.getByRole('button', { name: 'Show styles' }).click();
	await stars.getByRole('radio', { name: 'Ocean' }).click();
	await page.reload();
	await expect(stars).toContainText('Ocean, 2 of 16 unlocked');
	// Kept, even though no topic is mastered now
	await expect(card('Gem collector')).toContainText('platinum, level 4 of 5');
});

test('an exam date starts a countdown with a suggested pace', async ({ page }) => {
	await bookmarkRvs(page);
	// A Wednesday
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await page.goto('/rvs');
	const countdown = page.getByRole('region', { name: 'Exam countdown' });
	const exam = page.getByRole('textbox', { name: /Exam date/ });
	await expect(exam).toBeVisible();
	await expect(countdown).toBeHidden();

	await exam.fill('25.01.2027');
	await exam.press('Enter');
	await expect(countdown).toContainText(/19\s*days until the exam/);
	// Training from 11 to 24 January
	await expect(countdown).toContainText(/14\s*learning days left/);
	await expect(countdown).toContainText('Next learning day: Monday, 11. January 2027');
	// 390 topics on 3 days each, in 14 days
	await expect(countdown).toContainText('84 topics per learning day');

	await page.getByRole('button', { name: 'Wednesday' }).click();
	await expect(countdown).toContainText(/15\s*learning days left\s*including today/);
	await expect(countdown).toContainText('78 topics per learning day');
	await expect(countdown).toContainText(/Today: 0 of \d+ exercises done/);

	await page.clock.setFixedTime(new Date(2027, 0, 25, 8));
	await page.reload();
	await expect(countdown).toContainText('Good luck today!');
	await page.clock.setFixedTime(new Date(2027, 0, 26, 8));
	await page.reload();
	await expect(page.getByText('This exam is over.')).toBeVisible();
	await expect(countdown).toBeHidden();
});

/** A bucket that several browsers can use. Counts the requests by method. */
function fakeBucket() {
	const bucket = { file: undefined as string | undefined, requests: [] as string[], down: false };
	const serve = (context: BrowserContext) =>
		context.route('https://s3.example.org/**', async (route) => {
			const request = route.request();
			bucket.requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
			expect(request.url()).toContain('X-Amz-Signature=');
			const headers = { 'access-control-allow-origin': '*' };
			if (bucket.down)
				return route.fulfill({
					status: 403,
					headers,
					body: '<Error><Code>InvalidAccessKeyId</Code></Error>'
				});
			if (request.method() === 'PUT') {
				bucket.file = request.postData()!;
				return route.fulfill({ status: 200, headers });
			}
			return bucket.file === undefined
				? route.fulfill({ status: 404, headers, body: '<Error><Code>NoSuchKey</Code></Error>' })
				: route.fulfill({ status: 200, headers, body: bucket.file });
		});
	return { bucket, serve };
}

const solveWrong = async (page: Page, tool: string) => {
	await page.goto(`/rvs/${tool}`);
	await page.getByRole('button', { name: 'Show solution' }).click();
};

/** Slugs of the tools with saved progress. */
const savedTools = (page: Page) =>
	page.evaluate(() =>
		Object.keys(localStorage)
			.filter((key) => /^zzl:.*:progress$/.test(key))
			.map((key) => key.slice('zzl:'.length, -':progress'.length))
	);

test('progress is synced with a bucket, and asks before replacing anything', async ({
	browser
}, testInfo) => {
	const { bucket, serve } = fakeBucket();
	const laptop = await browser.newContext();
	const phone = await browser.newContext();
	await serve(laptop);
	await serve(phone);

	// Set up on the first device
	const page = await laptop.newPage();
	await solveWrong(page, 'hamming-trainer');
	await page.getByRole('button', { name: 'Sync', exact: true }).click();
	const settings = page.getByRole('dialog', { name: 'Sync with a bucket' });
	await settings.getByLabel('Endpoint').fill('s3.example.org/notes/');
	await settings.getByLabel('Bucket').fill('notes');
	await settings.getByRole('button', { name: 'Save and sync' }).click();
	await expect(settings.getByRole('alert')).toContainText('both keys');
	await settings.getByLabel('Access key').fill('the-key-id');
	await settings.getByLabel('Secret key').fill('the-secret');
	await settings.getByLabel('Name of this device').fill('Laptop');
	bucket.down = true;
	await settings.getByRole('button', { name: 'Save and sync' }).click();
	await expect(settings.getByRole('alert')).toContainText('The access key doesn’t exist.');
	bucket.down = false;
	await settings.getByRole('button', { name: 'Save and sync' }).click();
	await expect(page.getByText('Sync is set up')).toBeVisible();
	await expect(page.getByText('Synced just now')).toBeVisible();
	expect(bucket.file).toContain('hamming-trainer:progress');
	expect(bucket.file).not.toContain('the-secret');
	expect(bucket.file).not.toContain('the-key-id');
	expect(new Set(bucket.requests)).toEqual(
		new Set(['GET /notes/zufaulzumlernen/memory.json', 'PUT /notes/zufaulzumlernen/memory.json'])
	);

	// Neither does a normal export contain the credentials.
	const exported = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export', exact: true }).click();
	const exportText = await readFile(await (await exported).path(), 'utf8');
	expect(exportText).toContain('hamming-trainer:progress');
	expect(exportText).not.toContain('the-secret');

	await page.getByRole('button', { name: 'Sync settings' }).click();
	await expect(settings.getByLabel('Endpoint')).toHaveValue('https://s3.example.org');
	await expect(settings.getByLabel('Secret key')).toHaveValue('');
	await settings.getByLabel('Password', { exact: true }).fill('correct horse');
	await settings.getByLabel('Repeat password').fill('correct horse');
	const download = page.waitForEvent('download');
	await settings.getByRole('button', { name: 'Export token' }).click();
	const token = testInfo.outputPath('token.json');
	await (await download).saveAs(token);
	expect(await readFile(token, 'utf8')).not.toContain('the-secret');

	// On the second device, the token is enough.
	const other = await phone.newPage();
	await solveWrong(other, 'cidr-trainer');
	await other.locator('input[type=file]').setInputFiles(token);
	const password = other.getByLabel('Password');
	await password.fill('wrong horse');
	await password.press('Enter');
	await expect(other.getByRole('alert')).toContainText('Wrong password');
	await password.fill('correct horse');
	await password.press('Enter');
	const conflict = (page: Page) => page.getByRole('alertdialog');
	await expect(conflict(other)).toContainText('Laptop');
	await expect(conflict(other)).toContainText('just now');
	await expect(conflict(other).getByRole('row', { name: /^Exercises/ })).toContainText(/1\s*1/);
	await expect(conflict(other)).toContainText('never uploaded');
	// Both versions have to be visible on a phone.
	await other.setViewportSize({ width: 360, height: 800 });
	const table = conflict(other).locator('[data-slot=table-container]');
	expect(await table.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
	await other.screenshot({ path: testInfo.outputPath('conflict.png') });
	for (const size of [
		{ width: 320, height: 568 },
		{ width: 360, height: 640 }
	]) {
		await other.setViewportSize(size);
		const fits = async () => {
			const { x, y, width, height } = (await conflict(other).boundingBox())!;
			return x > 0 && y > 0 && x + width < size.width && y + height < size.height;
		};
		await expect.poll(fits).toBe(true);
		await other.screenshot({ path: testInfo.outputPath(`conflict-${size.width}.png`) });
	}
	const before = bucket.file;
	await conflict(other).getByRole('button', { name: 'Decide later' }).click();
	expect(bucket.file).toBe(before);
	await other.getByRole('button', { name: 'Sync now' }).click();
	await conflict(other).getByRole('button', { name: 'Use the uploaded one' }).click();
	await expect(conflict(other)).toBeHidden();
	expect(bucket.file).toBe(before);
	await other.goto('/rvs');
	const overview = (page: Page) => page.getByRole('region', { name: 'Progress', exact: true });
	await expect(overview(other)).toContainText('In progress 1');
	expect(await savedTools(other)).toEqual(['hamming-trainer']);

	// Progress on the second device arrives at the first one.
	await solveWrong(other, 'tcp-trainer');
	// The sync that starts with the page may be faster than the button, so the message varies.
	await expect(async () => {
		await other.getByRole('button', { name: 'Sync now' }).click();
		expect(bucket.file).toContain('tcp-trainer:progress');
	}).toPass();
	await expect(other.getByText('Synced just now')).toBeVisible();
	await page.goto('/rvs');
	await expect(conflict(page)).toContainText('You haven’t finished any exercises in this browser');
	await expect(conflict(page).getByRole('row', { name: /^Exercises/ })).toContainText(/1\s*2/);
	await conflict(page).getByRole('button', { name: 'Keep this browser’s' }).click();
	await expect(page.getByText('Uploaded the version of this browser')).toBeVisible();
	expect(bucket.file).not.toContain('tcp-trainer:progress');

	// The other version isn't lost.
	await page.getByRole('button', { name: 'Sync settings' }).click();
	const replaced = page.waitForEvent('download');
	await settings.getByRole('button', { name: 'Download replaced version' }).click();
	expect(await readFile(await (await replaced).path(), 'utf8')).toContain('tcp-trainer:progress');
	await settings.getByRole('button', { name: 'Stop syncing' }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Stop syncing' }).click();
	await expect(page.getByText('saved in this browser only')).toBeVisible();
	expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('the-secret');
	await expect(overview(page)).toContainText('In progress 1');
	expect(await savedTools(page)).toEqual(['hamming-trainer']);
	await laptop.close();
	await phone.close();
});

test('changes are uploaded every five minutes, and only then', async ({ context, page }) => {
	const { bucket, serve } = fakeBucket();
	await serve(context);
	await context.addInitScript(() =>
		localStorage.setItem(
			'zzl-private:credentials',
			JSON.stringify({
				endpoint: 'https://s3.example.org',
				bucket: 'notes',
				region: '',
				accessKeyId: 'a',
				secretAccessKey: 'b'
			})
		)
	);
	await page.clock.install();
	await page.goto('/rvs/hamming-trainer');
	await expect(page.getByText('Synced just now')).toBeVisible();
	const uploads = () => bucket.requests.filter((request) => request.startsWith('PUT')).length;
	expect(uploads()).toBe(1);
	await page.clock.runFor('06:00');
	expect(bucket.requests).toHaveLength(2);

	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.clock.runFor('00:02');
	await expect(page.getByText('with changes since then')).toBeVisible();
	await page.clock.runFor('00:20');
	await expect.poll(uploads).toBe(2);
	await expect(page.getByText('Synced just now')).toBeVisible();

	await page.getByRole('button', { name: 'Next exercise' }).click();
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.clock.runFor('04:00');
	expect(uploads()).toBe(2);
	await page.clock.runFor('01:30');
	await expect.poll(uploads).toBe(3);

	// Never overwrites a file it can't read.
	bucket.file = '{"app":"zufaulzumlernen","version":2}';
	await page.getByRole('button', { name: 'Sync now' }).click();
	await expect(page.getByText(/^Sync failed.*left alone/)).toBeVisible();
	expect(uploads()).toBe(3);
});

/** Answers everything wrong, which works for every tool. */
async function giveUp(page: Page, count: number) {
	for (let i = 0; i < count; i++) {
		await page.getByRole('button', { name: 'Show solution' }).click();
		await page.getByRole('button', { name: /^(Next question|See the result)$/ }).click();
	}
}

test('a daily run has to be done in one go', async ({ page }) => {
	test.slow();
	await bookmarkRvs(page);
	await page.clock.install({ time: new Date(2027, 0, 6, 10) });
	await page.goto('/');
	const goal = page.getByRole('group', { name: 'Daily goal' });
	const run = page.getByRole('link', { name: /^Daily run/ });
	await expect(run).toHaveAccessibleName('Daily run: 0 of 1 done');
	await run.click();
	const start = page.getByRole('button', { name: 'Start' });
	await start.click();
	await expect(page.getByText('Question 1 of 30')).toBeVisible();

	// A wrong answer isn't asked again, and leaving has to be confirmed.
	await giveUp(page, 2);
	await expect(page.getByText('Question 3 of 30')).toBeVisible();
	await page.getByRole('link', { name: 'Achievements', exact: true }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByText('Question 3 of 30')).toBeVisible();

	// Nobody is there anymore.
	await page.clock.runFor('30:00');
	await expect(page.getByRole('alert')).toContainText('Your 2 answers still count');
	await start.click();
	await giveUp(page, 30);
	const result = page.getByRole('region', { name: 'Result' });
	await expect(result).toContainText('Daily run finished');
	await expect(result).toContainText(/of 30 correct\s*0/);
	await expect(result).toContainText('+3');
	await expect(result.getByRole('listitem')).toHaveCount(30);
	await expect(start).toBeHidden();
	const stored = await page.evaluate(() => localStorage.getItem('zzl:runs'));
	expect(JSON.parse(stored!)).toMatchObject([{ type: 'daily', correct: 0 }]);

	// Now nothing asks for a confirmation.
	await page.getByRole('link', { name: 'Achievements', exact: true }).click();
	const card = page
		.getByRole('listitem')
		.filter({ has: page.getByRole('heading', { name: 'Daily driver' }) });
	await expect(card).toContainText('1 of 3');
	await page.goto('/');
	await expect(run).toHaveAccessibleName('Daily run: 1 of 1 done');
	await expect(goal).toContainText(/32\s*of 60/);
});

test('exam training has three runs in order, and an overclocked one doubles the quests', async ({
	page
}) => {
	await bookmarkRvs(page);
	await page.clock.setFixedTime(new Date(2027, 0, 12, 10));
	await page.addInitScript(() => {
		if (localStorage.getItem('zzl:schedule')) return;
		localStorage.setItem(
			'zzl:schedule',
			JSON.stringify({ learningDays: {}, exams: { rvs: '2027-01-20' } })
		);
		const day = Date.UTC(2027, 0, 12) / 86_400_000;
		localStorage.setItem(
			'zzl:runs',
			JSON.stringify([{ day, type: 'cold', correct: 30, time: 1000, target: 2000 }])
		);
		const quest = { type: 'volume', count: 39, done: false };
		localStorage.setItem(
			'zzl:quests',
			JSON.stringify({ day, items: [quest, { type: 'row', count: 3, done: false }] })
		);
	});
	await page.goto('/run');
	await expect(page.getByRole('group', { name: 'Cold boot' })).toContainText('30 of 30 correct');
	const start = (name: string) =>
		page.getByRole('group', { name }).getByRole('button', { name: 'Start' });
	await expect(start('Load test')).toBeVisible();
	await expect(start('Stress test')).toBeHidden();

	await page.goto('/');
	const goal = page.getByRole('group', { name: 'Daily goal' });
	await expect(page.getByRole('link', { name: 'Daily runs: 1 of 3 done' })).toBeVisible();
	await expect(goal).toContainText('Double stars');
	// Earlier versions only had three quests a day; the missing ones are added.
	const quests = goal.getByRole('list', { name: 'Quests' }).getByRole('listitem');
	await expect(quests).toHaveCount(6);
	await expect(quests.first()).toContainText('39 of 40');
	await page.goto('/rvs/hamming-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(page.getByRole('region', { name: /Notifications/ })).toContainText('+2 stars');
});

test('what was practiced offline is synced once the connection is back', async ({
	page,
	context
}) => {
	const { bucket, serve } = fakeBucket();
	await serve(context);
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl-private:credentials',
			JSON.stringify({
				endpoint: 'https://s3.example.org',
				region: '',
				bucket: 'notes',
				accessKeyId: 'a',
				secretAccessKey: 'b'
			})
		)
	);
	await page.goto('/rvs/hamming-trainer');
	await expect.poll(() => bucket.file).toBeDefined();
	await expect(page.locator('form [data-slot=card-title]')).toBeVisible();
	expect(bucket.file).not.toContain('hamming-trainer:progress');

	await context.setOffline(true);
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(page.getByText(/with changes since then/)).toBeVisible();
	expect(bucket.file).not.toContain('hamming-trainer:progress');
	await context.setOffline(false);
	await expect.poll(() => bucket.file).toContain('hamming-trainer:progress');
});

test.describe('offline', () => {
	test.use({ serviceWorkers: 'allow' });

	test('works without a connection after the first visit', async ({ page, context }) => {
		await page.goto('/');
		await page.evaluate(async () => {
			const { active } = await navigator.serviceWorker.ready;
			if (active?.state !== 'activated')
				await new Promise((resolve) => active?.addEventListener('statechange', resolve));
		});
		await context.setOffline(true);

		// Never opened before
		await page.goto('/rvs/hamming-trainer?quest=1');
		await expect(page.locator('form [data-slot=card-title]')).toBeVisible();
		await page.getByRole('button', { name: 'Show solution' }).click();
		await expect(page.getByRole('button', { name: 'Next exercise' })).toBeVisible();
		await page.getByRole('link', { name: 'All courses' }).click();
		await expect(page.getByRole('region', { name: 'Recently used' })).toContainText('Hamming code');
		expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
	});
});

test('mistakes come back as the same question, until they are right three times', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date(2027, 0, 5, 10));
	await bookmarkRvs(page);
	await page.addInitScript(
		(known) =>
			localStorage.setItem(
				'zzl:cidr-trainer:settings',
				JSON.stringify({ difficulty: 'easy', kinds: ['mask-to-prefix'], known })
			),
		allCidrKinds
	);
	const mask = page.locator('form').getByText(/^255\.[\d.]+$/);
	const answer = page.getByLabel(/Prefix length/);
	const next = page.getByRole('button', { name: 'Finish review' });

	await page.goto('/rvs/cidr-trainer');
	const asked = await mask.innerText();
	await page.getByRole('button', { name: 'Show solution' }).click();

	await page.goto('/review');
	await expect(page.getByText('Nothing to review today')).toBeVisible();
	await expect(page.getByText('tomorrow')).toBeVisible();

	for (const day of [6, 9, 16]) {
		await page.clock.setFixedTime(new Date(2027, 0, day, 10));
		await page.goto('/');
		await page.getByRole('link', { name: 'Review mistakes: 1 due today' }).click();
		await page.getByRole('button', { name: 'Start review' }).click();
		await expect(mask).toHaveText(asked);
		const bits = asked
			.split('.')
			.map((part) => Number(part).toString(2).replaceAll('0', '').length)
			.reduce((sum, ones) => sum + ones);
		await answer.fill(`/${bits}`);
		await answer.press('Enter');
		await next.click();
		await expect(page.getByText('1 of 1 question correct')).toBeVisible();
	}
	await expect(page.getByText('1 question learned this way so far.')).toBeVisible();
	await page.reload();
	await expect(page.getByText('No open mistakes')).toBeVisible();
});

test('a mock exam shows no solutions until it is handed in, and survives a reload', async ({
	page
}) => {
	await page.clock.install({ time: new Date(2027, 0, 5, 10) });
	await bookmarkRvs(page);
	await page.goto('/rvs');
	await page.getByRole('link', { name: 'Mock exam' }).click();
	await page.getByRole('button', { name: 'Start the exam' }).click();
	await expect(page.getByRole('timer')).toContainText(/(90:00|89:5\d) left/);
	const questions = page.getByRole('navigation', { name: 'Questions' }).getByRole('button');
	await expect(questions.nth(20)).toBeAttached();
	await expect(page.getByRole('button', { name: /Check|Show solution|hint/ })).toHaveCount(0);

	// Quizzes come first, as the groups keep their order.
	const option = page.locator('form').locator('[role=radio], [role=checkbox]').first();
	await option.click();
	await expect(questions.first()).toHaveAccessibleName('Question 1, answered');
	await page.clock.runFor(10 * 60_000);
	await page.reload();
	await expect(page.getByRole('timer')).toContainText(/(80:00|79:5\d) left/);
	await expect(option).toBeChecked();

	await page.getByRole('button', { name: 'Next question', exact: true }).click();
	await expect(questions.nth(1)).toHaveAttribute('aria-current', 'true');

	// The clock goes on while the page is closed.
	await page.goto('/');
	await page.clock.runFor(81 * 60_000);
	await page.goto('/rvs/exam');
	const result = page.getByRole('region', { name: 'Result' });
	await expect(result).toContainText('Not passed yet');
	await expect(result).toContainText('5.0');
	await expect(result).toContainText('of 90 points');
	await expect(page.getByText(/of 90 points in 90 min/)).toBeVisible();
	await expect(questions.first()).toHaveAccessibleName(/Question 1, (correct|partly|wrong)/);
	await expect(questions.nth(1)).toHaveAccessibleName('Question 2, wrong');
	await expect(page.locator('form ol li, form [data-slot=separator]').first()).toBeVisible();

	// Only the answered question counts as an exercise.
	const stored = await page.evaluate(() => localStorage.getItem('zzl:habit')!);
	expect(Object.values((JSON.parse(stored) as { counts: object }).counts)).toEqual([1]);
	await page.reload();
	await expect(result).toBeVisible();
	const again = await page.evaluate(() => localStorage.getItem('zzl:exams')!);
	expect((JSON.parse(again) as { results: unknown[] }).results).toHaveLength(1);
});

test('the weekly review is suggested on Sundays', async ({ page }) => {
	await page.clock.setFixedTime(new Date(2027, 0, 9, 10));
	await bookmarkRvs(page);
	await page.addInitScript(() => {
		localStorage.setItem(
			'zzl:schedule',
			JSON.stringify({ learningDays: { rvs: [0, 2, 4] }, exams: { rvs: '2027-03-01' } })
		);
		if (localStorage.getItem('zzl:habit')) return;
		const topic = (day: number) => ({
			recent: Array.from({ length: 8 }, () => true),
			correct: [3],
			run: { day, questions: [] },
			flawlessDays: [day - 2, day - 1, day],
			review: { day, interval: 7 }
		});
		// Wednesday, 6 January
		const day = Date.UTC(2027, 0, 6) / 864e5;
		localStorage.setItem(
			'zzl:habit',
			JSON.stringify({ counts: { [day - 7]: 20, [day]: 40 }, streak: { settled: day + 2 } })
		);
		localStorage.setItem(
			'zzl:cidr-trainer:progress',
			JSON.stringify({
				topics: { easy: { 'mask-to-prefix': topic(day) } },
				days: { '2027-01-06': { correct: 30, slow: 0, failed: 10, times: [] } }
			})
		);
		localStorage.setItem(
			'zzl:weeks',
			JSON.stringify({
				promotions: [
					{
						day,
						tool: 'cidr-trainer',
						kind: 'mask-to-prefix',
						name: 'Subnet mask → prefix',
						difficulty: 'easy',
						tier: 'mastered'
					}
				]
			})
		);
	});
	const suggestion = page.getByRole('button', { name: /Weekly review/ });

	await page.goto('/');
	await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
	await expect(suggestion).toHaveCount(0);

	await page.clock.setFixedTime(new Date(2027, 0, 10, 10));
	await page.goto('/');
	await expect(suggestion).toHaveAccessibleName('Weekly review, new');
	await suggestion.click();
	const activity = page.getByRole('region', { name: 'Activity' });
	await expect(activity).toBeInViewport();
	const numbers = activity.getByRole('group', { name: 'Numbers of the week' });
	await expect(numbers).toContainText('04. Jan to 10. Jan');
	await expect(numbers).toContainText('40');
	await expect(numbers).toContainText('75%');
	await expect(numbers).toContainText('1/3');
	const region = (name: string) => activity.getByRole('region', { name });
	await expect(region('Learned this week')).toContainText('Mastered');
	await expect(region('About to fade')).toContainText('3 days left');
	await expect(region('Pace for RvS')).toContainText('behind your pace');
	await expect(suggestion).toHaveAccessibleName('Weekly review');

	await activity.getByRole('button', { name: 'Details' }).click();
	await expect(region('About to fade')).toBeHidden();
});

/** Progress of a tool with these topics solid, their last review being on the given day. */
const solidProgress = (kinds: readonly string[], day: number, interval = 30) => {
	const topic = {
		recent: Array.from({ length: 8 }, () => true),
		correct: Array.from({ length: 30 }, () => 3),
		run: { day, questions: [] },
		flawlessDays: [],
		review: { day, interval }
	};
	const topics = Object.fromEntries(kinds.map((kind) => [kind, topic]));
	return JSON.stringify({
		topics: { easy: topics, medium: topics, hard: topics },
		days: { '2027-01-05': { correct: 40, slow: 0, failed: 0, times: [] } }
	});
};

/** Answers the question about encryption that is shown, whichever it is. */
async function solveEncryption(page: Page) {
	const form = page.locator('form');
	const text = await form.locator('[data-slot=card-title]').innerText();
	// Vite resolves the imports of the tool, Playwright can't.
	const { module } = await runnerImport<typeof import('../lib/tools/encryption-quiz/exercises')>(
		'/src/lib/tools/encryption-quiz/exercises.ts',
		{ configFile: false }
	);
	const { kinds, generators } = module.encryptionQuiz;
	const exercise = Object.keys(kinds)
		.flatMap((kind) => {
			const generate = generators[kind as keyof typeof kinds];
			return Array.from({ length: generate.questions!.hard }, (_, index) =>
				generate(() => 0, 'hard', index)
			);
		})
		.find(({ question }) => text.includes(question.replaceAll('`', '')))!;
	const { format, answer } = exercise.fields![0];
	for (const name of format.control === 'multiple' ? answer.split('\n') : [answer])
		await form
			.getByRole(format.control === 'multiple' ? 'checkbox' : 'radio', { name, exact: true })
			.click();
	await form.getByRole('button', { name: 'Check' }).click();
}

test('a boss appears once its topics are solid, and is lost after too many mistakes', async ({
	page
}) => {
	const day = Date.UTC(2027, 0, 5) / 864e5;
	await page.clock.install({ time: new Date(2027, 0, 6, 10) });
	await bookmarkRvs(page);
	await page.addInitScript(
		(progress) => {
			if (!localStorage.getItem('zzl:encryption-quiz:progress'))
				localStorage.setItem('zzl:encryption-quiz:progress', progress);
		},
		solidProgress(['keys', 'trust', 'sessions'], day)
	);
	await page.goto('/rvs');
	await expect(
		page.getByRole('link', { name: /^The Packet Rat, 0 of \d+ topics solid$/ })
	).toBeVisible();
	await page.getByRole('link', { name: 'The Man in the Middle, ready to fight' }).click();
	const boss = page.getByRole('listitem', { name: 'The Man in the Middle' });
	await expect(boss).toContainText('Bronze: 7 of 10 correct in 150% of the time');
	await expect(page.getByRole('listitem', { name: 'The Packet Rat' })).toContainText(
		/0 of \d+ topics solid/
	);
	await expect(page.getByRole('button', { name: 'Fight' })).toHaveCount(1);

	// Lost by mistakes
	await boss.getByRole('button', { name: 'Fight' }).click();
	await expect(page.getByText('3 more mistakes allowed')).toBeVisible();
	await giveUp(page, 4);
	const result = page.getByRole('region', { name: 'Result' });
	await expect(result).toContainText('The Man in the Middle got away');
	await expect(result).toContainText('Too many mistakes');
	await expect(result.getByRole('listitem')).toHaveCount(4);

	// Lost by the clock
	await boss.getByRole('button', { name: 'Fight' }).click();
	await expect(page.getByRole('timer').filter({ hasText: 'left' })).toBeVisible();
	for (let minute = 0; minute < 60 && !(await result.isVisible()); minute++) {
		await page.mouse.move(minute, minute);
		await page.clock.runFor('01:00');
	}
	await expect(result).toContainText('The time ran out');
	const stored = await page.evaluate(() => localStorage.getItem('zzl:bosses')!);
	expect(JSON.parse(stored)).toMatchObject([
		{ course: 'rvs', group: 'security', rank: 'bronze', hits: 0, won: false },
		{ won: false }
	]);

	// Leaving in the middle has to be confirmed.
	await boss.getByRole('button', { name: 'Fight' }).click();
	await page.getByRole('link', { name: 'Achievements', exact: true }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Run away' }).click();
	await expect(page).toHaveURL('/achievements');
});

test('a beaten boss earns stars, and comes back stronger the next day', async ({ page }) => {
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await bookmarkRvs(page);
	const day = Date.UTC(2027, 0, 6) / 864e5;
	await page.addInitScript(
		({ progress, day }) => {
			if (localStorage.getItem('zzl:quests')) return;
			localStorage.setItem('zzl:encryption-quiz:progress', progress);
			const quest = { type: 'boss', course: 'rvs', count: 0, done: false };
			localStorage.setItem('zzl:quests', JSON.stringify({ day, items: [quest], complete: true }));
		},
		{ progress: solidProgress(['keys', 'trust', 'sessions'], day - 1), day }
	);
	await page.goto('/');
	await page.getByRole('link', { name: 'Beat a boss' }).click();
	const boss = page.getByRole('listitem', { name: 'The Man in the Middle' });
	await boss.getByRole('button', { name: 'Fight' }).click();
	const health = page.getByRole('meter', { name: 'Health of the boss' });
	for (let hit = 0; hit < 7; hit++) {
		await expect(health).toHaveAttribute('aria-valuenow', String(7 - hit));
		await solveEncryption(page);
		await page.getByRole('button', { name: /^(Next question|See the result)$/ }).click();
	}
	await expect(page.getByRole('region', { name: 'Result' })).toContainText(
		'The Man in the Middle is defeated!'
	);
	await expect(page.getByRole('region', { name: /Notifications/ })).toContainText('+5 stars');
	await expect(boss).toContainText('Beaten today, back tomorrow and stronger');
	await page.goto('/');
	await expect(
		page.getByRole('list', { name: 'Quests' }).getByRole('listitem').first()
	).toContainText('Done');

	await page.clock.setFixedTime(new Date(2027, 0, 7, 10));
	await page.goto('/rvs/boss');
	await expect(boss).toContainText('Silver: 8 of 10 correct in 125% of the time');
});

test('gems go dull before they fade, and open their topic', async ({ page }) => {
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	const day = Date.UTC(2027, 0, 1) / 864e5;
	await page.addInitScript(
		(progress) => localStorage.setItem('zzl:hamming-trainer:progress', progress),
		solidProgress(['encode', 'check', 'overhead'], day, 7)
	);
	await page.goto('/rvs');
	const gems = page.getByRole('region', { name: 'Gems and bosses' });
	await gems.getByRole('button', { name: 'Show gems' }).click();
	await expect(gems).toContainText('Fades within a week: 9');
	// In the row at the top, and at the end of its group
	await expect(gems.getByRole('link', { name: /^The Packet Rat/ })).toHaveCount(2);
	await gems.getByTitle(/^How many parity bits\? \(Hard\): solid, fades in 2 days$/).click();
	await expect(page.getByRole('region', { name: 'Topic' })).toContainText(
		'Only: How many parity bits?'
	);
	await expect(page.getByRole('radio', { name: 'hard' })).toBeChecked();
	const question = page.locator('form [data-slot=card-title]');
	for (let i = 0; i < 4; i++) {
		await expect(question).toContainText('parity bits');
		await page.getByRole('button', { name: 'Show solution' }).click();
		await page.getByRole('button', { name: 'Next exercise' }).click();
	}
	await page.getByRole('button', { name: 'Practice all enabled exercises' }).click();
	await expect(page.getByRole('region', { name: 'Topic' })).toBeHidden();
});

test('the activity calendar opens past weeks', async ({ page }) => {
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await bookmarkRvs(page);
	await page.addInitScript(() => {
		const day = Date.UTC(2027, 0, 6) / 864e5;
		localStorage.setItem(
			'zzl:habit',
			JSON.stringify({
				counts: { [day]: 40, [day - 14]: 25, [day - 13]: 70 },
				streak: { settled: day - 1 }
			})
		);
	});
	await page.goto('/');
	const activity = page.getByRole('region', { name: 'Activity' });
	const numbers = activity.getByRole('group', { name: 'Numbers of the week' });
	await expect(activity).toContainText('135 exercises on 3 days');
	await expect(activity.getByRole('radio')).toHaveCount(53);
	await expect(activity.getByRole('radio', { name: /^Week of 04. January 2027/ })).toBeChecked();
	await expect(numbers).toContainText('04. Jan to 10. Jan');
	await expect(numbers).toContainText(/Exercises\s*40/);

	await activity.getByTitle('Thursday, 24. December 2026: 70 exercises').click();
	await expect(numbers).toContainText('21. Dec to 27. Dec');
	await expect(numbers).toContainText(/Exercises\s*95/);
	await expect(numbers).toContainText(/Days with practice\s*2\/7/);

	await activity.getByRole('button', { name: 'Details' }).click();
	await expect(activity.getByRole('region', { name: 'Learned this week' })).toBeVisible();
	await expect(activity.getByRole('region', { name: 'About to fade' })).toBeHidden();
	await numbers.getByRole('button', { name: 'Week after' }).click();
	await expect(numbers).toContainText('28. Dec to 03. Jan');
	// No text is cut off, whatever the width.
	for (const width of [1920, 1366, 1280, 1024, 800, 360]) {
		await page.setViewportSize({ width, height: 800 });
		const cut = await numbers.evaluate((group) =>
			[group, ...group.querySelectorAll('*')].some(
				(part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0
			)
		);
		expect(cut, `${width}px`).toBe(false);
	}
});

test('the home page has bookmarked courses, and the last achievements at the end', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date(2027, 0, 6, 10));
	await page.goto('/');
	await expect(page.getByRole('region', { name: 'Bookmarked' })).toBeHidden();
	await interactive(page);
	await page.getByRole('button', { name: 'Bookmark RvS' }).click();
	const day = Date.UTC(2027, 0, 5) / 864e5;
	await page.evaluate((day) => {
		localStorage.setItem('zzl:habit', JSON.stringify({ counts: { [day]: 80 } }));
		localStorage.setItem(
			'zzl:achievements',
			JSON.stringify({
				earned: { exercises: 2, quests: 1 },
				log: [{ id: 'quests', level: 1, day }]
			})
		);
	}, day);
	await page.reload();
	const headings = page.locator('main h2');
	await expect(headings).toHaveText([
		'Today',
		'Bookmarked',
		'Activity',
		'Courses',
		'Recent achievements'
	]);
	await expect(page.getByRole('region', { name: 'Bookmarked' }).getByRole('link')).toContainText(
		'topics mastered'
	);
	// Also still in the list of all courses
	await expect(page.getByRole('link', { name: /^rvs\// })).toBeVisible();

	const achieved = page.getByRole('region', { name: 'Recent achievements' }).getByRole('link');
	// Reached when the page was opened: 80 exercises on one day
	await expect(achieved.nth(0)).toContainText(/75 exercises on one day\s*bronze · Today/);
	await expect(achieved.nth(1)).toContainText(/20 quests done\s*bronze · Yesterday/);
	await expect(achieved.nth(2)).toContainText(/1,000 exercises finished\s*silver · Earlier/);
});

test('quests are only picked once a course is bookmarked', async ({ page }) => {
	await page.goto('/rvs/hamming-trainer');
	await page.getByRole('button', { name: 'Show solution' }).click();
	await page.goto('/');
	await page.getByRole('button', { name: 'Bookmark RvS' }).click();
	const quests = () =>
		page.evaluate(() => {
			const stored = localStorage.getItem('zzl:quests') ?? '{}';
			return (JSON.parse(stored) as { items?: unknown[] }).items?.length;
		});
	await expect.poll(quests).toBe(6);
});

test('code in exercises is colored', async ({ page }) => {
	await page.goto('/rvs/c-memory?topic=arrays&level=easy');
	const code = page.locator('form pre');
	const next = page.getByRole('button', { name: 'Next exercise' });
	await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
	while (!(await code.count())) {
		await page.getByRole('button', { name: 'Show solution' }).click();
		await next.click();
	}
	await expect(code).toContainText('char name');
	await expect(code.getByText('char', { exact: true })).toHaveCSS('color', 'rgb(97, 175, 239)');
});

test('a course can end with a presentation instead of an exam', async ({ page }) => {
	await page.clock.setFixedTime(new Date(2027, 0, 10, 12));
	await page.addInitScript(() => {
		localStorage.setItem('zzl:favorite-courses', '["hapra"]');
		localStorage.setItem(
			'zzl:schedule',
			JSON.stringify({ learningDays: {}, exams: { hapra: '2027-01-20' } })
		);
	});
	await page.goto('/');
	await expect(page.getByText('Presentation in 10 days').first()).toBeVisible();

	await page.goto('/hapra');
	await expect(page.getByText('Presentation date')).toBeVisible();
	await expect(page.getByRole('link', { name: /mock exam/i })).toBeHidden();
	expect((await page.request.get('/hapra/exam')).status()).toBe(404);

	// Three days before, the training begins.
	await page.clock.setFixedTime(new Date(2027, 0, 17, 12));
	await page.goto('/');
	await expect(page.locator('html')).toHaveClass(/has-intensive/);
	await expect(page.getByText('Presentation in 3 days').first()).toBeVisible();
});

test('number answers can be calculations, and typical mistakes are explained', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'zzl:interest-trainer:settings',
			JSON.stringify({
				difficulty: 'easy',
				kinds: ['simple'],
				known: [
					'simple',
					'compound',
					'duration',
					'effective',
					'equivalent',
					'day-count',
					'mixed',
					'basics'
				]
			})
		)
	);
	await page.goto('/iuf/interest-trainer');
	const form = page.locator('form');
	const question = await form.getByText(/earn simple interest/).innerText();
	const [, capital, rate, months] = question
		.match(/€([\d,]+) earn .* of ([\d.]+)% .* after (\d+) months/)!
		.map((text) => Number(text.replaceAll(',', '')));

	// Only the interest, without the capital, typed the German way
	const answer = page.getByLabel(/Final value/);
	await answer.fill(`${(capital * months * rate) / 100}`.replace('.', ','));
	await answer.press('Enter');
	await expect(form.getByText('That is only the interest, without the capital.')).toBeVisible();

	await answer.fill(`${capital} * (1 + ${months} * ${rate}%)`);
	await answer.press('Enter');
	await expect(form.getByText('Correct', { exact: true })).toBeVisible();
});
