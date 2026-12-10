## MODIFIED Requirements

### Requirement: Proof commands
The repo SHALL provide `npm run proof` (svelte-check, build, unit and component tests) and `npm run proof:full` (proof
plus Playwright e2e). Both SHALL print the name of every passed test and exit non-zero on any failure. Each e2e worker
SHALL serve the app on `$PORT` plus its worker index with its own fresh database `.e2e/<port>.db`, so up to three runs
on ports ten apart can execute at once and nothing touches the dev database.

#### Scenario: Proof prints test names and passes
- **WHEN** `npm run proof` runs on a clean checkout with all tests passing
- **THEN** the output lists each passed unit test by name and the command exits 0
- **proof:** manual (infrastructure; proven by running it — its output is the evidence every other unit relies on)

#### Scenario: Proof fails on a failing check
- **WHEN** a typecheck error, build error or failing test is present
- **THEN** `npm run proof` (and `npm run proof:full`) exits non-zero
- **proof:** manual (infrastructure; proven by running it once with a deliberately failing test during U1)

#### Scenario: Proof-full runs e2e on per-worker databases
- **WHEN** `PORT=5420 npm run proof:full` runs with two workers
- **THEN** Playwright lists every passed e2e test by name, and the servers used `.e2e/5420.db` and `.e2e/5421.db`, not the dev database
- **proof:** e2e ("Scenario: Each worker gets its own server and database")

## REMOVED Requirements

### Requirement: E2E runs each check once per viewport
**Reason**: Replaced by title-tag routing (S7): a test runs on `desktop` unless it carries `@phone` or `@both`, and the
runtime `test.skip(info.project.name …)` lines go.
**Migration**: See "E2E projects and isolation" (tag routing scenarios and the tag guard).

### Requirement: Look rules share one walk
**Reason**: `e2e/look.test.ts` and its look walk are cut with the CSS, geometry and screenshot e2e (S10, S14: its 44 px
target check is retired).
**Migration**: Overflow and accessibility move to "Layout and accessibility smoke"; colour, font and size rules stay
guarded by the design tokens, not by e2e.

## ADDED Requirements

### Requirement: E2E projects and isolation
Playwright SHALL run two projects, `desktop` (1280×800) and `phone` (390×844, touch, mobile). A test SHALL run in
`desktop` only unless its title carries `@phone` (phone only) or `@both` (both projects); a test that depends on the
phone layout or on touch (it reads `isMobile`, `hasTouch` or the project name) SHALL carry one of the two tags, and no
test SHALL carry both. A test that only uses `request` SHALL run on `desktop`; a test that sets its own viewport SHALL
be `@phone` or desktop by that viewport. Each Playwright worker SHALL start its own built adapter-node server
(`node build`, from `$E2E_APP_DIR` when set) through the worker-scoped fixture in `e2e/fixtures.ts`, on port `$PORT`
(default 4173) plus its `workerIndex`, with `DATABASE_PATH=.e2e/<port>.db` (and that file's `-wal`/`-shm`) removed
before the server starts and `PROTOCOL_HEADER=x-forwarded-proto`, and SHALL poll `/healthz` until it answers before
the worker's first test; a taken port SHALL fail the worker loudly, naming the port. The config SHALL have no
`webServer` block and every e2e test file SHALL import `test` from `./fixtures.ts`. Every request SHALL send
`x-forwarded-proto: http`. Playwright SHALL use 3 workers in CI and 2 locally. Every page an e2e test opens SHALL be
hydrated (`html[data-hydrated]`) before the test interacts.

#### Scenario: Each worker gets its own server and database
- **WHEN** `PORT=5420 npm run proof:full` runs with two workers
- **THEN** each test's server listens on `5420 + workerIndex`, that server's database is `.e2e/<its port>.db`, and the dev database `rues-arcade.db` is not touched
- **proof:** e2e

#### Scenario: A replacement worker starts on its own port
- **WHEN** Playwright replaces a crashed worker and the new worker has `workerIndex` 3 while `PORT` is 4173
- **THEN** the fixture starts its server on 4176 with `.e2e/4176.db`
- **proof:** unit

#### Scenario: A stale worker database is removed
- **WHEN** `.e2e/<port>.db`, `.e2e/<port>.db-wal` and `.e2e/<port>.db-shm` exist from an earlier run and the worker for that port starts
- **THEN** all three files are deleted before the server starts, so the server creates a fresh database
- **proof:** unit

#### Scenario: Tests wait until the worker's server answers
- **WHEN** the fixture has started the server
- **THEN** it polls `/healthz` until it answers 200 before yielding, and when the server never answers within the timeout the worker fails with the server's output in the error
- **proof:** unit

#### Scenario: A taken port is refused
- **WHEN** a worker's port already has a listener, or the `/healthz` answer comes before the worker's own server has printed its listening line
- **THEN** the fixture fails with "already taken" and the port number in the first case, and in the second keeps waiting and fails with the server's output instead of testing against the foreign server
- **proof:** unit

#### Scenario: CI runs three workers, local runs two
- **WHEN** `playwright.config.ts` is loaded with `CI` set and without it
- **THEN** `workers` is 3 with `CI` set and 2 without
- **proof:** unit

#### Scenario: Every e2e file uses the worker fixture
- **WHEN** `playwright.config.ts` and every `e2e/*.test.ts` are read
- **THEN** the config has no `webServer` block, every test file imports `test` from `./fixtures.ts`, and none imports `test` from `@playwright/test`
- **proof:** unit

#### Scenario: The suite is green side by side on three workers
- **WHEN** the whole suite runs with `--workers=3`, and the files that write saved players, surveys or played lists run with `--workers=3 --repeat-each=3`
- **THEN** every test passes in each round
- **proof:** manual (one-off suite property: the runs are recorded in U2's report and read at Gate 2)

#### Scenario: Untagged tests run on desktop only
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test without `@phone` or `@both` in its title is listed under `desktop` and not under `phone`
- **proof:** unit

#### Scenario: Phone tests run on the phone only
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test with `@phone` in its title is listed under `phone` and not under `desktop`
- **proof:** unit

#### Scenario: Tests tagged both run in both projects
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test with `@both` in its title is listed once under `phone` and once under `desktop`
- **proof:** unit

#### Scenario: A phone-dependent test without a tag fails the guard
- **WHEN** the tag guard reads an e2e test that reads `isMobile`, `hasTouch` or the project name and carries neither `@phone` nor `@both`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: A test tagged phone and both fails the guard
- **WHEN** the tag guard reads an e2e test whose title carries both `@phone` and `@both`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: No runtime project skips remain
- **WHEN** every file under `e2e/` is read
- **THEN** none calls `test.skip` with the project name, so request-only tests and self-sized tests run in exactly one project by their tags
- **proof:** unit

#### Scenario: App is hydrated before tests interact
- **WHEN** an e2e test opens or reloads an app page through the fixture's `page`
- **THEN** the navigation resolves only after `html[data-hydrated]` is present
- **proof:** e2e

### Requirement: E2E failure diagnosis
In CI (`CI` set) Playwright SHALL retry a failed test once and keep its trace (`trace: 'retain-on-failure'`); locally it
SHALL not retry. A test that fails and then passes on its retry SHALL leave the run green and be reported as flaky; a
test that fails twice SHALL leave the run red.

#### Scenario: CI retries a failing e2e test once
- **WHEN** `playwright.config.ts` is loaded with `CI` set
- **THEN** `retries` is 1 and `use.trace` is `retain-on-failure`
- **proof:** unit

#### Scenario: Local e2e runs do not retry
- **WHEN** `playwright.config.ts` is loaded without `CI`
- **THEN** `retries` is 0
- **proof:** unit

#### Scenario: A test that passes on retry is flaky, not red
- **WHEN** a test that fails on its first attempt and passes on its second runs under the repo's CI retry setting
- **THEN** Playwright exits 0 and its JSON report marks the test `flaky`
- **proof:** unit

#### Scenario: A test that fails twice stays red
- **WHEN** a test that fails on both attempts runs under the repo's CI retry setting
- **THEN** Playwright exits non-zero and its JSON report marks the test `unexpected`
- **proof:** unit

### Requirement: E2E waits on conditions
E2E tests and helpers SHALL NOT use `waitForTimeout`, `networkidle` or a `setTimeout` sleep (`new Promise((r) =>
setTimeout(r, n))`, also inside `page.evaluate`); `test.setTimeout` budgets and `page.clock` are not sleeps. They SHALL wait with auto-waiting assertions,
`expect.poll` or a response wait. A check that something does not happen SHALL watch an explicit window (`stays` in
`e2e/helpers.ts`). E2E tests SHALL NOT read `Date.now` or `performance.now`; a test that needs a time uses the fixed
`T0` or the fake clock (`page.clock`), advances it, and then polls. Tests that do not exercise motion SHALL turn it off
with `calm(page)`.

#### Scenario: No fixed waits in e2e
- **WHEN** every file under `e2e/` is read
- **THEN** none contains `waitForTimeout`, `networkidle` or a `setTimeout` sleep, while `test.setTimeout(…)` budgets and `page.clock` calls pass the guard
- **proof:** unit

#### Scenario: A setTimeout sleep fails the wait guard
- **WHEN** the wait guard reads an inline sample that awaits `new Promise((r) => setTimeout(r, 200))`, and one that only calls `test.setTimeout(90_000)` and `page.clock.runFor(1000)`
- **THEN** it flags the first, naming the file and line, and passes the second
- **proof:** unit

#### Scenario: No wall-clock timing in e2e
- **WHEN** every file under `e2e/` is read
- **THEN** none calls `Date.now` or `performance.now`
- **proof:** unit

#### Scenario: A nothing-happens check watches an explicit window
- **WHEN** `stays` watches a value that does not change, and then one that changes inside its window
- **THEN** the first call resolves after the window, and the second fails as soon as the value changes
- **proof:** e2e

#### Scenario: Fake-clock tests advance the clock and then poll
- **WHEN** a Clocktower timer test advances `page.clock` (also across a reload) and reads the timer
- **THEN** it reads it through an auto-waiting assertion or `expect.poll`, never a one-shot read right after the clock moves
- **proof:** e2e ("Scenario: Reload keeps the remaining time", "Scenario: Last minute warns without blocking")

### Requirement: Test tags and tiers
A test whose title carries `@smoke` SHALL be one of the critical journeys listed in design.md (one full game per game,
the roster, saved players, content editing, the home tiles) or the tarball runtime test; a test whose title carries
`@nightly` SHALL be a long matrix (a loop over four or more viewport sizes). No test SHALL carry both. The suite SHALL
hold no throw-away tests: no screenshot-only e2e and no e2e that only checks CSS values, geometry or motion.

#### Scenario: Critical journeys are tagged smoke
- **WHEN** `playwright test --list --grep @smoke` lists the suite
- **THEN** it lists exactly the critical journeys of design.md → Contracts → Smoke list, including "Scenario: Server starts from any working directory", the test that runs the unpacked tarball
- **proof:** unit

#### Scenario: A critical journey without smoke fails the guard
- **WHEN** the tag guard reads the suite and a test on the smoke list lacks `@smoke`, or is missing
- **THEN** the guard fails and names the test
- **proof:** unit

#### Scenario: A test tagged smoke and nightly fails the guard
- **WHEN** the tag guard reads an e2e test whose title carries both `@smoke` and `@nightly`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: A size matrix without nightly fails the guard
- **WHEN** the tag guard reads an e2e test that calls `setViewportSize` in a loop over four or more sizes and carries no `@nightly`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: Long matrix tests are tagged nightly
- **WHEN** `playwright test --list` lists the suite with `--grep @nightly` and with `--grep-invert @nightly`
- **THEN** every size-matrix test is listed only with `--grep @nightly`, and every smoke-list test only with `--grep-invert @nightly`
- **proof:** unit

#### Scenario: Cut e2e files are gone
- **WHEN** the files under `e2e/` are listed
- **THEN** `smoke.test.ts`, `look.test.ts`, `ui-text.test.ts`, `clocktower-atmosphere.test.ts` and `clocktower-night-layout.test.ts` are absent, and no remaining e2e file calls `page.screenshot`
- **proof:** unit

### Requirement: Layout and accessibility smoke
`e2e/layout-smoke.test.ts` SHALL open the core pages (Home, every game's start page, one play screen per game, the
Spieler page, the Inhalte pages) on phone and desktop and SHALL find no horizontal page scroll and no request to
another origin. It SHALL run `@axe-core/playwright` on the same pages and find no serious or critical violation; an
excluded rule SHALL be scoped to its selector with a one-line reason in the test, never fixed in app code by this
change.

#### Scenario: Core pages do not scroll sideways
- **WHEN** each core page is open on phone and on desktop
- **THEN** the document is no wider than the viewport
- **proof:** e2e

#### Scenario: Core pages load nothing from other origins
- **WHEN** each core page is open
- **THEN** every request it makes, fonts and decoration included, goes to the app's own origin
- **proof:** e2e

#### Scenario: Core pages have no serious accessibility violations
- **WHEN** axe runs on each core page
- **THEN** it reports no serious or critical violation outside the listed exclusions, and each exclusion names its rule, its selector and a reason
- **proof:** e2e

### Requirement: Component tests
Vitest SHALL run a second project, `component`, next to the node `unit` project: it SHALL render Svelte components in
Chromium through `vitest-browser-svelte` and `@vitest/browser-playwright` (in lockstep with the repo's `vitest`), pick
up `src/**/*.component.test.ts`, mock the `$app/*` modules a component imports through
`src/lib/testing/component.ts`, and run in `npm run test:unit`, so `proof` runs it. The component project SHALL stay
under about one minute.

#### Scenario: Component tests run in Chromium in proof
- **WHEN** `npm run test:unit` runs
- **THEN** the verbose output lists the `component` project's tests as passed, and a component test reports a Chromium user agent and a rendered, clickable component
- **proof:** component

#### Scenario: A component that imports app modules renders with mocks
- **WHEN** a component test renders a component that imports from `$app/navigation` or `$app/state`
- **THEN** it renders with the mocked modules, and a call the component makes to the mocked navigation is recorded
- **proof:** component

#### Scenario: A Svelte transition completes in a component test
- **WHEN** a component test toggles an element that has a Svelte `transition:` off
- **THEN** the element is removed from the DOM once the transition ends, without a fixed wait
- **proof:** component

#### Scenario: Component packages follow vitest
- **WHEN** `package.json` and `package-lock.json` are read
- **THEN** `@vitest/browser-playwright` resolves to the same version as `vitest`, and `vitest-browser-svelte` declares a peer range that includes it
- **proof:** unit

#### Scenario: The component project stays under a minute
- **WHEN** `npm run test:unit` runs after the last test group has moved
- **THEN** the `component` project's duration in the output is under about 60 s
- **proof:** manual (timing; read from the proof output at Gate 2)

### Requirement: Tests at the lowest tier
A scenario whose behaviour lives in one screen or component SHALL be proven by a component test, one whose behaviour
lives in a reducer, a server route or a pure function by a unit test; e2e SHALL keep journeys across pages, the
runtime against the tarball, persistence across reloads and behaviour that needs the whole app. An e2e file or test
SHALL be deleted only after every scenario it proved has its replacement passing in `proof` (or is removed with a
reason in its unit's ledger) and the coverage comparison shows no client line it covered left uncovered. Every
scenario's proof line SHALL name the tier that holds its test.

#### Scenario: A replaced e2e test is deleted only after its replacement covers it
- **WHEN** an e2e test listed for a move in design.md → Test disposition has been deleted
- **THEN** every scenario it proved names a component or unit test that passes in `proof`, or is removed with a reason in the unit's ledger, and `coverage.md` shows no client line of that file's coverage left uncovered or names the line with its reason
- **proof:** manual (cross-file evidence; Verify's scenario table and `coverage.md`, read at Gate 2)

#### Scenario: Journeys stay end to end
- **WHEN** `npm run proof:full` runs after the last group has moved
- **THEN** its list output still shows every test of the smoke list
- **proof:** manual (suite structure; read from the proof:full list output at Gate 2)

#### Scenario: Every scenario of the change names a passing test
- **WHEN** Verify collects every scenario of this change's delta specs
- **THEN** each `unit`, `component` or `e2e` proof line finds its test passed in the proof output, and the scenario table shows no gap
- **proof:** manual (Verify's Layer 2 table in `verification.md`)

### Requirement: Coverage evidence
`npm run coverage` SHALL run the `unit` and `component` projects with `@vitest/coverage-v8` and write a per-file report.
`npm run coverage:e2e` SHALL build a separate sourcemapped build outside `build/`, run the given e2e files against it
with Chromium JS coverage collected per test, and map it to source files. `scripts/coverage-diff.mjs` SHALL compare two
reports by path relative to the repo, so baselines from another worktree still compare. Neither command SHALL run in
CI, and the release build SHALL carry no sourcemaps.

#### Scenario: Unit and component coverage per file
- **WHEN** `npm run coverage` runs
- **THEN** it writes a per-file report under `coverage/` that lists `.ts` and `.svelte` files under `src/lib/`
- **proof:** manual (measurement tool; run once at Gate 2)

#### Scenario: E2E client coverage comes from a sourcemapped measurement build
- **WHEN** `npm run coverage:e2e` runs for one e2e file
- **THEN** it builds outside `build/` with sourcemaps, runs that file against the measurement build and writes per-source-file client coverage
- **proof:** manual (needs a full build and e2e run; its output is in `coverage.md`)

#### Scenario: Raw Chromium coverage maps to source files
- **WHEN** the converter reads a recorded Chromium JS coverage file of a page served by the measurement build
- **THEN** it reports covered and uncovered lines per original `src/` file, not per bundled chunk
- **proof:** unit

#### Scenario: Coverage diff names lines lost by a replacement
- **WHEN** the diff script compares an e2e file's coverage with its replacement's coverage, and one line was covered only by the e2e file
- **THEN** it prints that source file and line and exits non-zero; with no such line it exits 0
- **proof:** unit

#### Scenario: Coverage baselines compare across worktrees
- **WHEN** the diff script compares a report recorded under one worktree path with one recorded under another
- **THEN** it matches files by their path from `src/` on and reports only real differences
- **proof:** unit

#### Scenario: The release build carries no sourcemaps
- **WHEN** `build/` is listed after `npm run build`
- **THEN** it holds no `.map` file
- **proof:** unit

#### Scenario: Coverage is not a CI gate
- **WHEN** every workflow under `.github/workflows/` is read
- **THEN** none runs `npm run coverage` or `npm run coverage:e2e`
- **proof:** unit
