# zufaulzumlernen

Personal collection of interactive study tools for the user's BSc Computer Science at TU Dortmund.
The site is organized like a filesystem: courses are directories, tools are symlinked into them.

Keep this file current: it is the project's memory. Record decisions, conventions and user
preferences here, not details that are obvious from the code.

## User preferences

- Always `pnpm` / `pnpx`, never `npm` / `npx`.
- Never offer a way to reset or delete scores (the user doesn't want to lose stats by accident).
- UI and explanations in English. The user's first language is German, so show the German term next to
  key vocabulary (with `lang="de"`); course titles stay in German with an English subtitle.

## Commands

- `pnpm dev`, `pnpm build`
- `pnpm check` (types), `pnpm lint`, `pnpm format`
- `pnpm test:unit --run`, `pnpm test:e2e` (much faster with `pnpm exec playwright test --fully-parallel --workers=5`)

## Deployment

Every push to `main` deploys to https://learn.leox.dev (GitHub Pages, `.github/workflows/deploy.yml`). The repository
`learn.leox.dev` is public. The domain is set in the repository's Pages settings, so the site runs at the root, without
a base path.

## Structure

- `src/lib/catalog/tools.ts`: registry, each tool exists once, keyed by slug, component lazy-loaded.
- `src/lib/catalog/courses.ts`: courses → thematic groups → tool slugs (the "symlinks"). Courses are always
  sorted alphabetically by their short names (the user's request), everywhere, bookmarked ones too; `app.html` has a copy of
  the order (`courseOrder`). Within a course, array order is display order. A tool may be linked from several courses.
- `src/lib/tools/<slug>/`: everything belonging to one tool. Logic in plain `.ts` with unit tests.
- `src/lib/trainer/`: shared base of all exercise tools. `exercise.ts` has the types (`TrainerDefinition`,
  `Exercise`, `Field`, `AnswerFormat`), `formats.ts` common answer formats, `state.svelte.ts` the saved settings and
  progress (`TrainerState`), `Trainer.svelte` what tools render, `TrainerPage.svelte` the whole page. A tool only supplies generators and, if needed,
  snippets (`visual` for figure/hint/solution, `customField` for own inputs such as the DNS diagram).
- `src/lib/finance/`: shared base of the IuF tools. `math.ts` has the formulas, `numbers.ts` fields for decimal numbers, `visual.ts` and
  `FinanceTrainer.svelte` the hints with formulas and the charts (`FinanceChart.svelte`).
  - `euroField`, `rateField` and `numberField` accept results that are slightly off from rounding (set `scale` if intermediate results are
    large), German and English notation, and calculations such as `500 * 1.03^4`. `mistakes` explains typical wrong results.
  - `RichText` shows `K_{0}` and `q^{2}` as sub- and superscripts.
- `src/lib/persisted.svelte.ts`: `Persisted`, reactive localStorage value. Use it for all saved state,
  with keys like `<tool-slug>:settings`. Progress belongs to the tool, not to the course it was opened from.
- `src/lib/practice.ts`: shared pieces of adaptive practice (recent attempts, review intervals, `pickArea`) and statistics.
- `src/lib/mastery.ts`: tiers of a topic (exercise kind × difficulty), as the user defined them:
  - In progress: tried. Solid: every question answered correctly 3 times. Mastered: the whole set answered without a
    mistake on 3 different days. Exercises with random values count as one question, with 3 exercises as the set.
  - One mistake makes a mastered topic solid (one more flawless set brings it back); more than 2 of the last 8 put it in progress.
  - Knowledge fades (`fade`): after the review interval (7 to 60 days, longer with each spaced repetition) one tier is
    lost, then another one every 28 days. Only tiers change; scores and days are never lost.
  - Icons and colors are in `components/tiers.ts`: gem, thumbs-up, person-running, circle-question-mark (the user's choice).
  - Progress of quizzes is stored by the position of the question, so add new questions at the end of a list.
- `src/lib/planner.ts` (pure, tested) and `src/lib/schedule.svelte.ts` (saved settings): learning days per weekday and one
  exam date per course, set on the course page (`CourseSchedule.svelte`). The home page shows the result above the recent
  tools: `Today.svelte` is one card with the daily goal and, below a line, each course (`TodayCourse.svelte`). Rules the user asked for:
  - The two weeks before an exam replace all learning days. The exam day and the day before always belong to its course.
  - With several exams close together, courses take turns in blocks of 2 to 3 days, never daily. The plan depends only on
    the dates, so it doesn't change while it is being followed.
  - The day bar always starts on Monday. The calendar button next to it adds the three following weeks.
  - The dice open a random tool of today's courses that isn't mastered yet. On the course page, they choose from that course.
  - Days without a plan show the course the user struggles with the most (`mostStruggling`).
  - Only bookmarked courses are planned or suggested, and only they can have learning days and an exam date. Removing the bookmark keeps
    the settings. Without a bookmarked course, the "Today" section is hidden.
- `src/lib/course-progress.ts`: topics of a course by tier. `CourseMastery.svelte` shows them on the home page and in the
  overview of the course page (`CourseOverview.svelte`).
- `src/lib/pacing.ts`: suggested topics and exercises per learning day, so that everything is mastered the day before the
  exam, including repetitions of what fades until then. Shown with the countdowns (days and learning days left) on the
  course page (`ExamCountdown.svelte`) if an exam date is set. The exam day itself doesn't count as a learning day.
- Exercises can be repeated exactly: each one has a `seed`, and `replay` (`trainer/exercise.ts`) generates it again. So
  generators and tools must not use `Math.random` or the date, only `rng`. Changing a generator changes the saved exercises, too.
- Mistake review (`/review`): questions with a wrong first attempt, from tools, runs and exams, come back after 1, 3 and 7 days until all
  three reviews are right; another mistake starts over. `mistakes.ts` (pure), `mistakes.svelte.ts` (saved). Only the last 3 mistakes of
  a topic with random values are kept, or else the list would never end. The button with the number of due questions is next to the runs.
- Mock exams (`/[course]/exam`, so no tool can have the slug `exam`): 90 minutes for 90 points. A question is worth its target time in
  minutes, and tools with longer exercises get more points. `exam.ts` (pure: choice, points, grades), `exams.svelte.ts` (saved).
  - The paper is saved with all answers, so it survives a reload. The clock goes on, and it is handed in when the time is up.
  - No checks, hints or solutions before that. Then every question with an answer counts as an exercise; empty ones only earn no points.
  - The grades are a common scale (50% to pass), not the one of a real exam. The first passed exam of a day earns 10 to 30 stars.
- Home page order (the user's request): Today, recently used, bookmarked courses, activity, all courses, recent achievements. Bookmarked
  courses are also in the list of all courses, in alphabetical order, not pinned to its top. The rows of cards share `CardSlider.svelte`.
- Activity (`Activity.svelte`): the calendar of the last year (`activity.ts`, `ActivityCalendar.svelte`), whose columns choose the week, with
  its numbers on the right (`week-stats.ts`), or below if there is no room. The user wants the highlight of the week subtle, and no large
  numbers, but no text that is cut off either.
- Weekly review (`WeekReview.svelte`, `week.ts`, `week.svelte.ts`): the "Details" of the chosen week in the same card, not a page of its own
  (the user's request): whether the pace is enough for the exams, what was learned and what fades within 7 days. Suggested next to the runs
  on Sundays, and on Mondays for the last week. `finishExercise` logs when topics become solid or mastered, as the progress of the tools only
  knows the current tier.
- Offline (`src/service-worker/`, with its own `tsconfig.json`): the first visit saves the whole site (about 3 MB), so that it works on the
  bus. Pages come from the server if it answers within 3 seconds, so new versions show up at once. Old files stay until no tab uses them.
  `static/manifest.webmanifest` makes it installable. Playwright blocks the service worker, except in the test for offline use.
- Motivation ("get myself hooked", the user's request). It mainly rewards mastering topics and regularity. There are no
  leaderboards, and no lives that would stop the user from practicing. Nothing is shown for mistakes.
  - `src/lib/habit.ts` (pure) and `habit.svelte.ts` (saved): exercises per day, daily goal, learning day streak.
    The user practices at least 45 minutes on a normal day and wants limits that are hard to reach, so the full goal is 60
    exercises (or the suggested pace of today's exams, if that is more), and 30 are the minimum that keeps the streak. If the
    minimum changes again, keep the old one for past days (`minimumOn`). Quest targets and levels are based on the same 60. Free days and
    exam days never break the streak. Every 7 learning days in a row earn a freeze, which saves one missed day. Past days are
    settled when the site is opened, so changing the learning days later doesn't change them.
  - `src/lib/quests.ts` (pure): six quests per day from 28 types, two of each group: what is urgent, a step ahead, a
    challenge. They are picked once, stay the same all day, and avoid the types of the last time and similar ones (`alike`).
    Quests about a tool link to `?quest=<number>`; if it is about a topic, the trainer only asks for that one until it is done.
    Quests also count when they are fulfilled without the link. New types only need an entry in `questTypes`, a group,
    candidates, a rule in `advanceQuest` and an icon.
  - Runs (`/run`): 30 questions from all tools of today's courses in one go, 90% about topics that aren't mastered. Usually one
    daily run; during the two weeks before an exam three that get harder: cold boot, load test, stress test (the names are
    Claude's choice). `runs.ts` (pure): types, choice of questions, stars, what counts as an interruption. `runs.svelte.ts`: saved
    results, never reset. `run-session.svelte.ts`: the run in progress, deliberately not saved.
    - It ends after more than 60 seconds on other tabs, or 5 minutes without input (more for long exercises).
    - On the home page, they are only a button with a short bar next to the dice (`RunButton.svelte`), as the card of the day
      must stay low (the user's request).
    - Tools don't know about runs, reviews and exams: `Trainer.svelte` shows only one question if there is a question context
      (`question-context.ts`, `SingleExercise.svelte`), else the whole page (`TrainerPage.svelte`). So every exercise tool works in
      all of them automatically.
    - Everything right within the target time is "overclocked": the quests of the whole day earn double stars, the daily ring
      glows, and there are fireworks.
  - Gems and bosses (`GemMap.svelte`, in the overview of the course page): every topic is a gem in the color of its difficulty, which
    fills with the tiers and goes dull a week before it fades (`fadesSoon`, as in the weekly review). Only the row of bosses is visible at
    first, as the gems take up too much space (the user's request); a button expands them. There, each group ends with its boss again
    (`BossBadge.svelte`).
    - Every course group has a `boss` in `courses.ts`, with a name and an icon that really match. It appears once all topics of the group are solid, and
      stays after the first fight. `boss.ts` (pure): ranks, questions, stars. `bosses.svelte.ts`: saved fights, never reset.
    - A fight (`/[course]/boss`, so no tool can have the slug `boss`) has 10 hard questions against one clock, which stops while
      reading solutions. A beaten boss comes back the next day on the next rank, bronze to diamond (names are Claude's choice).
    - Runs and fights share `QuestionSession`, `SessionQuestion.svelte` and `SessionGuard.svelte` (breaks, leaving by accident).
  - `?topic=<kind>&level=<difficulty>` opens a tool that only asks for that topic. Use `TopicLink.svelte` wherever a topic is listed.
  - `src/lib/achievements.ts` (pure) and `achievements.svelte.ts` (saved): 22 achievements with five levels (bronze to diamond)
    and 15 secret ones, shown on `/achievements`. The user wants them to be worth grinding for, so the last levels take
    months. Reached levels are saved and never lost, even if topics fade. `log` has the
    days for the recent achievements on the home page. Most numbers come from the progress of the tools;
    the rest is counted in `Stats`. Runs of correct answers count across all tools, so never use the `streak` of a tool for them.
    A topic counts once a day for flawless sets and comebacks. Records also show the current run (`now`).
    The user doesn't want to know the secret ones: never name or hint at them in messages, commit messages or this file.
  - Stars: 1 per quest, 3 more for all six, 3 to 30 per run, 5 to 80 per boss rank, 10 to 200 per level, 50 per secret. They are never spent. Stars,
    runs and overclocked runs unlock styles of the daily ring (`ringStyles`, colors in `components/ring-colors.ts`), the only place with colors
    other than the theme's. There are 16, two rows on computers: 8 for stars, then 4 for runs and 4 for overclocked ones. The choice is
    collapsed to save space (the user's request). When prices go up, styles that are already unlocked have to stay unlocked (`keptRings`).
  - `src/lib/daily.svelte.ts`: today's courses, goal and quests, and `finishExercise`, `finishRun` and `finishBoss`, which return what
    was earned (tier, goal, streak, quest, achievement). `celebrate.ts` shows that as one animated toast. A tool without `Trainer` has to call `finishExercise`.
  - Shown in `DailyCard.svelte` (home page) and `DailyStatus.svelte` (tool pages, which load the goal after the page).
- `src/lib/recents.svelte.ts`: recently used tools, shown as a card slider (`RecentTools.svelte`) on the home page. Tools with scores
  register `loadProgress` in `tools.ts`, a module exporting `summarize()`, so their card and their entry on the course page (`ToolStats.svelte`) show metrics.
  `DailyChart` overlays the median time line on the attempt columns at the user's request; the line has its own
  scale, so its values must stay readable in the legend. "Needs practice" on cards is neutral, not red.
  A tool only counts as used once an exercise is finished (right or wrong), not when it is opened: `TrainerPage.svelte` calls
  `recordVisit` (runs don't), and a tool without `Trainer` has to do it itself.
- `src/lib/time-tracking.svelte.ts`: per-tool "Track time" switch, rendered by the tool page for every tool and
  passed to it as `trackTime`. Tools measure with `Stopwatch` (pauses while the tab is hidden). Without the
  switch, no time is recorded, as the user then practices with pauses, such as on the bus. Exceptions are modes that are about
  time: runs and the quest `quick`, which bring their own timer. Recorded times of correct first attempts are always shown in
  `DailyChart`, even if the switch is off. Correct answers over the tool's target time (per exercise kind, scaled by
  difficulty) have the outcome `slow`; they still count as successes for ratings and streaks.
- `src/lib/backup.ts`: export/import of all `zzl:` localStorage keys (footer on every page). New `Persisted`
  values are included automatically, so their `parse` must tolerate old or invalid data.
- Memory sync (the user's own S3-like bucket), next to export and import in the footer (`DataControls.svelte`):
  - `sync.ts` (pure): credentials, the decision what to do, fingerprints. `sync.svelte.ts`: when it happens. `s3.ts`: requests,
    signed with `aws4fetch` in the address, so that the bucket's CORS settings need no extra headers.
  - Only `<bucket>/zufaulzumlernen/memory.json` is read or written. It is a backup plus where and when it was uploaded (device
    name and time zone, no location lookup), so it can also be imported by hand.
  - It syncs when the site is opened, every five minutes if something changed, when coming back to the tab after that time, when
    the connection comes back, and with "Sync now".
  - A version from elsewhere is never overwritten or taken over without asking (`SyncConflict.svelte`, with statistics from
    `memory-stats.ts`). The version that wasn't chosen is kept in this browser and can be downloaded in the settings. A file that can't
    be read is left alone.
  - Credentials and sync state use `privatePrefix` (`zzl-private:`) instead of `zzl:`, so they are never exported or uploaded.
    Anything else that must stay in one browser belongs there too.
  - `token.ts`: "Export token" is a file with the credentials, encrypted with a password (PBKDF2 and AES-GCM). The normal import
    recognizes it, asks for the password, saves the credentials and syncs.
  - To test real signatures, don't rely on `s3rver`: it accepts every version 4 signature.
- `src/lib/favorites.svelte.ts`: bookmarked courses, shown in the top bar without icons (too much teal otherwise). The user
  replaced the star with a bookmark; the storage key is still `favorite-courses`, so that nothing is lost.
- Routes: `/` (courses), `/achievements`, `/review` and `/run` (so no course can have these slugs), `/[course]` (groups and tools), `/[course]/[tool]`. Groups are not in the URL, so
  regrouping never breaks links.

## Adding things

- **Tool**: create `src/lib/tools/<slug>/`, register it in `tools.ts`, link it from at least one course group
  in `courses.ts` (enforced by `catalog.spec.ts`). The page renders title and `<h1>`; the tool does not.
- **Exercise tool**: export a `TrainerDefinition` from `exercises.ts`, create the `TrainerState` in
  `progress.svelte.ts`, render `<Trainer>`, and add the definition to the `trainer/definitions-*.spec.ts` of its course.
  They all call `checkDefinitions` (`check-definitions.ts`) and are separate files so that they run at the same time.
- **Exercise kind in an existing tool**: new kinds are enabled automatically for existing users. Only tools whose
  settings predate the stored `known` list need `kindsAddedLater` (CIDR trainer).
- After adding topics, update `app.e2e.ts`: the number of topics and the pace, and the `known` lists of tools with new kinds.
- **Quiz**: an exercise tool whose generators come from `quizGenerators` (`trainer/quiz.ts`), with questions per topic
  and difficulty. One correct and three plausible wrong options; the correct one must not stand out by its length.
  Questions with numbers should be functions with random values. A wrong answer ends the question, without a retry.
  Include real multiple choice questions (`correct: [...]` instead of `answer`) as well, mainly on medium and hard, since
  the user wants them for being harder: at least one per topic and difficulty, also on easy (checked by `checkDefinitions`).
  They have checkboxes, single choice has radio buttons, and a line above the options says which one it is. Vary the number of correct options, and make sure that each
  option is clearly true or false. All of them have to be right to count.
- **Matching questions**: `classify` (one item, pick its category) and `statements` (several statements, two categories) in
  `trainer/quiz.ts`. Quiz kinds can be mixed into a trainer by spreading `quizGenerators` into its `generators`.
- **Course**: add an entry to `courses.ts`, with a boss for every group. No new routes needed.

## Conventions

- SvelteKit 3, Svelte 5 runes, Tailwind 4. Import via `#lib/….js` (not `$lib`); `$app/env`, not
  `$app/environment`.
- Static site (`adapter-static`): every page is prerendered with its content, for fast loading (the user asked for it).
  `entries` in the `+page.ts` files lists the pages. Unknown paths get `404.html`. Don't add server-side code.
- Anything that depends on saved data, the current date or random values can't be prerendered: show it only when
  `saved.ready` (`persisted.svelte.ts`) is true, and a skeleton of the same size before. Nothing may move when it is replaced, not
  even by a few pixels (the user's request); an e2e test compares all texts, buttons and cards at three widths.
  - Text that is known before belongs into the skeleton. Where only its length is known, use it invisibly, so that it wraps the same way.
  - Where the size depends on data, attach `rememberHeight('<name>')` to the real element and use `h-(--<name>-height)` in the
    skeleton, or `rememberRows` and `--<name>-rows` for grids. `app.html` sets the sizes of the last visit before the first paint, per
    window width, and classes such as `has-exam` for what will show up. It also shows the bookmarked courses in the top bar.
  - Numbers of unknown width come after icons, not before them. Texts that are replaced in place need the same number of lines.
  - The exercise on the screen is kept (`keepOpen`, not exported or synced), as a new one after a reload would have another height.
  - Fonts (`fonts.css`, Latin only) are preloaded and `optional`: one that arrives late is used from the next page load on.
  - When a component changes, change its skeleton too.
- Dates are shown the German way, with English names: `Monday, 08. February 2027` (`formatLongDay`) and `08.02.2027`
  (`DateInput.svelte`). Don't use native date fields, they follow the browser's language.
- UI: use shadcn-svelte components (`src/lib/components/ui/`) wherever one fits; add more with
  `pnpx shadcn-svelte@latest add <name>`. That folder is generated (not linted or formatted): don't edit it,
  wrap or pass classes instead.
- Colors: zinc base, teal accent. Only use the theme tokens from `src/routes/layout.css` (`bg-card`,
  `text-muted-foreground`, `text-primary` for teal, `text-destructive`, …). In shadcn, `accent` is a gray hover
  background, not the teal. Light/dark is handled by `mode-watcher`: it follows
  the system unless the user picks light or dark in the top bar menu.
- Fonts: `font-sans` (Inter) for the interface, `font-serif` (Crimson Pro) for paragraphs and long text, at least
  `text-base` because it runs small, `font-mono` (Cascadia Code) for code, IP addresses, paths. `RichText` sets
  addresses and prefixes inside prose in mono, at 0.8em to match the size of the serif letters.
- Outcome colors (user's choice): `correct` lime-600, `slow` yellow-600, `failed` red-600, for graph fills and
  icons, not for text. Use `bg-slow-striped` next to `bg-correct`: the two hues look alike when color-blind.
- Checked answers are highlighted as a whole in `correct` or `failed`, not in teal (the user's request). Teal only means selected.
- Code is shown with `CodeBlock.svelte`, in the colors of One Monokai (the user's choice). `highlight.ts` knows C, VHDL and HTTP.
- Icons inside circles use `{@attach centerIcon}`, as many Lucide icons are slightly off-center.
- A difficulty next to a topic is a `DifficultyBadge` (colored icon and name), never text in brackets. Its colors `easy`,
  `medium` and `hard` differ from the outcome colors on purpose.
- German terms after an English heading or label use `GermanTerm.svelte`, which keeps enough distance (the user's request).
- Every tool has its own fitting `icon` in `tools.ts`; no generic file icons.
- Icons: `@lucide/svelte/icons/<name>` (the user asked for lucide-svelte, which is deprecated in favor of it).
- Confirmations use `ConfirmDialog.svelte`, feedback uses `toast` from `svelte-sonner`.
- Exercises: generators take an `rng` so tests can be seeded. Malformed input is not counted as an attempt,
  only the first attempt is scored, and every solution comes with an explanation.

## Courses

| Slug    | Short | Module                             |
| ------- | ----- | ---------------------------------- |
| `rvs`   | RvS   | Rechnernetze und verteilte Systeme |
| `hapra` | HaPra | Hardwarepraktikum                  |
| `iuf`   | IuF   | Investition und Finanzierung       |

RvS groups follow the network layers, with the German layer name as title, plus topics that span the layers.

HaPra has no written exam: it ends with a short talk about the last task (`presentation` in `courses.ts`). Such a course
gets only `trainingDays` (3) reserved days before the date instead of two weeks, the goal is "solid" instead of "mastered"
(`untilSolid`), there is no mock exam, and texts say "presentation" (`examName`). `app.html` has its own copy of the
training days (`trainingDays`), kept in sync by `catalog.spec.ts`. Timing diagrams use `trainer/Waveform.svelte`.

IuF ends with a written exam: 90 minutes, single choice, with a non-programmable calculator. Lecture and exercises are relevant. The
lecture rounds intermediate results to three decimals, which the tolerance of the number fields allows.

## Learning materials (past exams, exercise sheets)

The user puts them in the project root. PDFs are gitignored; never commit or publish them.

1. Go through every task. If the answer can be checked automatically (numbers, tables, order of steps), build an
   exercise tool with a generator for it, or add a kind to an existing tool.
2. Cover what is left ("explain", "write code") with multiple choice quizzes on the same knowledge. Don't ask for free
   text or code. Continue until every task is covered.
3. **Never let a task, or a part of one, appear in a tool.** Only the topic and the method may be the same. Use
   different wording, scenarios, host, person and node names, numbers, addresses, code and struct layouts. This goes
   for everything in the repository, which is public: tools, tests, comments, this file and commit messages.
4. Random values must not be able to reproduce a task either. If there are few possible values, leave out the sizes the
   task uses (that is why the Hamming trainer skips some word lengths).
5. Before committing, search `src` for the names and numbers of the material.
6. Once every task is covered and checked, delete the PDF and anything extracted from it, without asking again. Only the
   table below remains, so note there what was covered.

| Material                                                                                              | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RvS exam, winter 2025/26                                                                              | Covered and deleted: TCP, subnetting, Hamming, distance vector, DNS (trainers); security, C sockets (quizzes)                                                                                                                                                                                                                                                                                                                                                                                                            |
| RvS exercise sheets 1–7 with solutions, winter 2026/27                                                | Covered and deleted: delays, ports, checksum, TCP segments and traces, congestion control, Dijkstra and forwarding tables, fragmentation, Hamming overhead (trainers); basics, HTTP, DNS, rdt, IPv6/DHCP/NAT, C memory, TCP sockets (quizzes)                                                                                                                                                                                                                                                                            |
| RvS lecture slides, chapters 1–4 and chapter 5 part 1, winter 2026/27                                 | Covered and deleted: CRC and parity, Hamming distance, bursts, sliding windows, TCP handshake, RTT and flow control, longest prefix matching, flow tables, Bellman-Ford, IPv6 notation, end-to-end delay, throughput, fairness (trainers); services and protocols, Internet structure and security, e-mail, P2P, streaming, caches and cookies, DNS records, ICMP, tunnels, routers, OSPF, BGP, SDN, SNMP, QUIC, link layer tasks (quizzes). Still missing: chapter 5 part 2 (the rest of the link layer) and later ones |
| HaPra exercise sheets 1–8 and graded submissions 2–7, winter 2026/27                                  | Covered and deleted: drivers and delays, gates, multiplexers, encoders, adders, flip-flops, shift registers, detectors, counters, multipliers, RAM timing (trainers); VHDL, simulation, kinds of memory (quizzes). The submissions added the course’s VHDL style (quiz) and p = A ⊕ B as an alternative. The last task (a processor) comes in January                                                                                                                                                                    |
| IuF exercise sheets 1–12, solutions 1–9, tutorials 1–9, case study and lecture slides, winter 2026/27 | Covered and deleted: interest, annuities, loans, static methods, net present value and internal rate, payback, budgets, taxes, forms of financing, shares, order books, capital increases, depreciation, bonds, yield curve, return statistics, decisions under risk, portfolios and CAPM (trainers); behavioral finance and terms (quizzes). The solutions to sheets 10–12 weren’t published yet                                                                                                                        |
