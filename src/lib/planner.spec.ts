import { describe, expect, it } from 'vitest';
import {
	dayNumber,
	formatDay,
	formatLongDay,
	fromGermanDate,
	intensiveDays,
	parseDay,
	planDays,
	planExams,
	toGermanDate,
	weekday,
	type Exam
} from './planner';

const exams = (days: Record<string, number>): Exam[] =>
	Object.entries(days).map(([course, day]) => ({ course, day }));

/** One character per day, such as "AABB"; shared days are in brackets. */
function draw(plan: Map<number, string[]>): string {
	return [...plan]
		.sort(([a], [b]) => a - b)
		.map(([, courses]) => (courses.length > 1 ? `[${courses.join('')}]` : courses[0]))
		.join('');
}

describe('days', () => {
	it('numbers calendar days', () => {
		const day = parseDay('2027-02-08')!;
		expect(dayNumber(new Date(2027, 1, 8, 23, 59))).toBe(day);
		expect(dayNumber(new Date(2027, 1, 9, 0, 0))).toBe(day + 1);
		expect(weekday(day)).toBe(0);
		expect(weekday(day - 1)).toBe(6);
		expect(formatDay(day, { weekday: 'long' })).toBe('Monday');
	});

	it('formats and reads dates the German way', () => {
		expect(formatLongDay(parseDay('2027-02-08')!)).toBe('Monday, 08. February 2027');
		expect(toGermanDate('2027-02-08')).toBe('08.02.2027');
		for (const text of ['08.02.2027', '8.2.2027', ' 8. 2. 2027 '])
			expect(fromGermanDate(text)).toBe('2027-02-08');
		for (const text of ['30.02.2027', '2027-02-08', '08.02.27', '02/08/2027'])
			expect(fromGermanDate(text)).toBeUndefined();
	});

	it('rejects days that do not exist', () => {
		for (const text of ['', '2027-2-8', '2027-02-30', '2027-13-01', 'tomorrow'])
			expect(parseDay(text)).toBeUndefined();
	});
});

describe('planExams', () => {
	it('reserves two weeks and the exam day for a single exam', () => {
		const plan = planExams(exams({ A: 100 }));
		expect(Math.min(...plan.keys())).toBe(86);
		expect(draw(plan)).toBe('A'.repeat(15));
		expect(planExams([]).size).toBe(0);
	});

	it('takes turns before exams that are close to each other', () => {
		expect(draw(planExams(exams({ A: 100, B: 103 })))).toBe('AAAAAABBBAABBAABBB');
		expect(planExams(exams({ B: 103, A: 100 }))).toEqual(planExams(exams({ A: 100, B: 103 })));
		expect(draw(planExams(exams({ A: 100, B: 107 })))).toMatch(/^A{7,}B{2,3}.*AAB{5}BB$/);
	});

	it('shares days that belong to two exams', () => {
		expect(draw(planExams(exams({ A: 100, B: 101 })))).toMatch(/A\[AB\]B$/);
		expect(draw(planExams(exams({ A: 100, B: 100 })))).toMatch(/[AB]\[AB\]\[AB\]$/);
	});

	it('leaves days between distant exams free', () => {
		const plan = planExams(exams({ A: 100, B: 120 }));
		expect(plan.has(101)).toBe(false);
		expect(plan.get(106)).toEqual(['B']);
	});

	it('keeps its rules for any combination of two to four exams', () => {
		const offsets = [0, 1, 2, 3, 4, 5, 6, 7, 9, 12, 14, 17];
		for (const b of offsets)
			for (const c of offsets)
				for (const d of [undefined, ...offsets]) {
					const all = exams({
						A: 100,
						B: 100 + b,
						C: 100 + c,
						...(d === undefined ? {} : { D: 100 + d })
					});
					const plan = planExams(all);
					const label = `${b} ${c} ${d}: ${draw(plan)}`;
					for (const { course, day } of all) {
						expect(plan.get(day), label).toContain(course);
						expect(plan.get(day - 1), label).toContain(course);
					}
					const days = [...plan.keys()].sort((x, y) => x - y);
					const openTo = (day: number) =>
						all.filter((exam) => day <= exam.day && day >= exam.day - intensiveDays);
					for (const day of days) {
						// Nothing is trained after its exam or too early.
						for (const course of plan.get(day)!)
							expect(
								openTo(day).map((exam) => exam.course),
								label
							).toContain(course);
						// No single days, unless exams force them.
						const [course] = plan.get(day)!;
						const alone = ![day - 1, day + 1].some((other) => plan.get(other)?.includes(course));
						expect(alone, label).toBe(false);
					}
				}
	});

	it('reserves a short training as a single block', () => {
		const short = { course: 'P', day: 100, training: 3 };
		expect(draw(planExams([short]))).toBe('PPPP');
		// In the middle of the training for another exam
		const plan = planExams([short, { course: 'A', day: 106 }]);
		expect(draw(plan)).toBe('AAAAAPPPPAAAAAA');
		// Never takes the two days of another exam
		expect(draw(planExams([short, { course: 'A', day: 98 }]))).toMatch(/AAPP$/);
	});

	it('gives every course a fair share', () => {
		const plan = planExams(exams({ A: 100, B: 102, C: 105 }));
		const shares = ['A', 'B', 'C'].map(
			(course) => [...plan.values()].filter((courses) => courses.includes(course)).length
		);
		expect(Math.max(...shares) - Math.min(...shares), draw(plan)).toBeLessThanOrEqual(3);
	});
});

describe('planDays', () => {
	const monday = parseDay('2027-02-01')!;
	const weekdays = [['A'], [], ['A', 'B'], [], [], [], []];

	it('uses the learning days of each course', () => {
		const plan = planDays({ weekdays, exams: [] }, monday, 3);
		expect(plan.map(({ courses }) => courses)).toEqual([['A'], [], ['A', 'B']]);
		expect(plan.every(({ intensive }) => !intensive)).toBe(true);
	});

	it('lets exam training override them', () => {
		const plan = planDays({ weekdays, exams: [{ course: 'C', day: monday + 15 }] }, monday, 17);
		expect(plan[0]).toMatchObject({ courses: ['A'], intensive: false });
		expect(plan[1]).toMatchObject({ courses: ['C'], intensive: true, exams: [] });
		expect(plan[2].courses).toEqual(['C']);
		expect(plan[15]).toMatchObject({ courses: ['C'], exams: ['C'] });
		expect(plan[16]).toMatchObject({ courses: ['A', 'B'], intensive: false });
	});
});
