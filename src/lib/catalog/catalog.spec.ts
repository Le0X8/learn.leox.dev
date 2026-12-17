import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { courses, coursesLinking, courseTools, findCourse, findLinkedTool, tools } from './index';
import type { ToolSlug } from './index';

const slugs = Object.keys(tools) as ToolSlug[];

describe('catalog', () => {
	it.each(slugs)('links %s into at least one course', (slug) => {
		expect(coursesLinking(slug).length).toBeGreaterThan(0);
	});

	it('uses unique, URL-safe slugs', () => {
		const courseSlugs = courses.map((course) => course.slug);
		expect(new Set(courseSlugs).size).toBe(courseSlugs.length);
		for (const slug of [...courseSlugs, ...slugs]) expect(slug).toMatch(/^[a-z0-9-]+$/);
	});

	it.each(courses)('links each tool only once in $slug', (course) => {
		const linked = courseTools(course);
		expect(new Set(linked).size).toBe(linked.length);
	});

	it('only resolves tools through courses that link them', () => {
		const rvs = findCourse('rvs')!;
		expect(findLinkedTool(rvs, 'cidr-trainer')).toBe(tools['cidr-trainer']);
		expect(findLinkedTool(rvs, 'toString')).toBeUndefined();
		expect(findCourse('nope')).toBeUndefined();
	});
});

it('leaves the addresses of other pages alone', () => {
	for (const { slug } of courses)
		expect(['achievements', 'review', 'run', 'week']).not.toContain(slug);
	// Within every course
	expect(slugs).not.toContain('exam');
	expect(slugs).not.toContain('boss');
});

it('tells app.html how long the training for presentations is', async () => {
	const html = await readFile('src/app.html', 'utf8');
	const entries = courses.flatMap(({ slug, presentation }) =>
		presentation ? [`${slug}: ${presentation.trainingDays}`] : []
	);
	expect(html).toContain(`const trainingDays = { ${entries.join(', ')} };`);
});

it('sorts courses by their short names, also in app.html', async () => {
	const shorts = courses.map(({ short }) => short.toLowerCase());
	expect(shorts).toEqual(shorts.toSorted());
	const html = await readFile('src/app.html', 'utf8');
	expect(html).toContain(
		`const courseOrder = [${courses.map(({ slug }) => `'${slug}'`).join(', ')}];`
	);
});
