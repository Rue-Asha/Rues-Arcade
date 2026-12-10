## Context

Rues-Arcade's e2e suite has 50 files (~13.5k lines with helpers and walks, ~440 tests) and runs every test in both
Playwright projects (888 runs) against one `webServer` and one database, with Playwright's default worker count, no
retries, no trace and no report. Seven tests sleep (`clocktower-night` 3, `clocktower-show` 1, `feud` 3; no `setTimeout` sleep — the 19
`setTimeout` hits are `test.setTimeout` budgets), `Date.now` /
`performance.now` sit in `look`, `frame`, `helpers.settled`, `clocktower-day-layout`, `clocktower-day-marks` and
`walks/clocktower-day.ts`, and 35 files assert geometry, CSS, motion or screenshots. The specs carry 421
`proof: e2e`, 308 `unit` and 50 `manual` lines; tests are titled "Scenario: <title>", so every move carries its spec
line. The PR e2e step median is ~1610 s on `homelab-check`.

This is the Rues-Arcade rollout of the Creative-Archive pilot. The pilot's archive
(`Creative-Archive` `origin/main`, `openspec/changes/archive/2026-12-09-ci-test-overhaul/`) and its files are the model;
builders read them with `git -C /home/Rue/Repos/RA-Echosystem/Creative-Archive show origin/main:<path>` and adapt
names (`creative-archive` → `rues-arcade`, `PORT` 4400 → 4700, cron 02:17 → 03:47, no `CREATIVE_ARCHIVE_TEST`,
`BODY_SIZE_LIMIT` or `MOCKUP_PHOTOS_DIR`; Arcade has no `/__test/*` routes, its empty-DB tests use `emptyServer`).

## Goals / Non-Goals

**Goals:** S1–S15, S17 and S18 of scope.md for this repo: a diagnosable red run, the check `checks / build-and-test`,
one server and database per worker, no fixed waits, one project per test, `@smoke` / `@nightly` tiers and a nightly
run, CSS/geometry/motion e2e cut to a layout and axe smoke, a component tier with Clocktower, Feud and Imposter moved
down, coverage evidence, specs following the tests, the two red timer tests fixed, docs, and release 0.7.5.

**Non-Goals:** see proposal → Non-Goals. S16 does not apply: ruleset 24514889 requires no checks (GET on 2026-12-09:
rules `deletion`, `non_fast_forward`, `pull_request` with 0 approvals).

## Decisions

Scope decisions (Gate 0, unchanged; see scope.md → Decisions):

- One openspec change per repo, all named `ci-test-overhaul`, with the same scope.md; this repo ships its own PR.
- All pilot decisions 1–13 apply by reference (pilot design.md → Decisions, P1–P12 below by number). Pilot decision 14
  (no bump, no tag) is overridden: `release: tag` → patch bump 0.7.4 → 0.7.5 and tag `v0.7.5`.
- Branch `flow/ci-test-overhaul` in `~/.cache/flow/Rues-Arcade/ci-test-overhaul`; units from
  `flow-unit start /home/Rue/Repos/RA-Echosystem/Rues-Arcade ci-test-overhaul U<n>`; primary checkout never touched.
- The 400 s target applies to PR runs on homelab, measured per repo after the merge.
- CI port 4700, nightly cron 03:47, `docs/release.md` layout: orchestrator defaults following the pilot.

Pilot planning decisions reused as is: **P3** `component` is a proof tier (`openspec/config.yaml` updated at
planning); **P4** tags are title suffixes, `desktop` → `grepInvert: /@phone\b/`, `phone` → `grep: /@phone\b|@both\b/`,
proof lines name tests without their tags; **P5** local `proof:full` runs everything, only `gate.yml` filters;
**P6** the gate and nightly ask for `--reporter=list,html` themselves; **P7** worker server helpers are pure and
unit-tested in `scripts/e2e-server.ts`; **P8** guards read the real suite (`playwright test --list --reporter=json`,
no server) plus inline samples per rule; **P9** axe exclusions instead of app fixes; **P11** on a choking homelab
runner the fallback is `workers: 2` in CI (one line plus its scenario, by a fixer at Ship); **P12** spike fallback
(`svelte/server` in node, harness delta rewritten, the moved groups shrink to props-only rendering).

Rollout planning decisions:

- **A1 Contract wave.** Wave 1 holds every shared interface: U1 the workflows and runbook, U2 the Playwright config,
  worker fixture, helpers, tags and guards across all of `e2e/` (mechanical: imports, project skips → tags, origin
  plumbing), U3 the component project, spike and coverage tooling. Later units never edit `e2e/fixtures.ts`,
  `playwright.config.ts`, `vite.config.ts` or the guard files of another unit; `e2e/helpers.ts` is owned by U2 in wave
  1 and by U10 in wave 4 only. A helper a later unit needs lives in its own test file.
- **A2 Area units by file.** Wave 2 splits `e2e/` by area with disjoint files: U4 Clocktower, U5 Feud, Imposter and the
  four other games, U6 the shell (look, frame, deco, home, start, pager, demo, content, players, roster, healthz) plus
  the new layout smoke. Each removes the waits and wall-clock reads in its files, cuts per S10 and trims kept tests
  to their behaviour. Wave 3 moves single-screen behaviour down (S11): U7 Clocktower, U8 Feud and Imposter.
- **A3 Delta owners.** A capability's delta is written by exactly one unit, the last that changes its evidence:
  `harness`, `release` at planning (U3 touches `harness` only on spike fallback); `codes`, `duck`, `most-likely`,
  `wavelength` by U5; `clocktower` by U7 (from `ledger/U4.md` plus its own moves); `feud`, `imposter` by U8 (from
  `ledger/U5.md`); `design-system`, `game-engine`, `catalogue`, `content-store`, `demo`, `roster`, `players` by U9 (from
  the ledgers of U2, U4, U5, U6). Any other unit writes rows into its ledger. Wave-3 units leave a test e2e if its name
  appears in a proof line of a U9 capability, so U9 never races them.
- **A4 Look-rule scenarios are decided now.** `look.test.ts` is cut whole (U6), so every scenario whose proof names a
  look test ("<Game> screens meet the look rules", "Frame keeps the look rules", "Clocktower look rules on every screen",
  "Contrast and layout rules hold with decoration") is removed by its delta owner with the reason "look walk cut (S10);
  overflow and contrast now in layout-smoke". No unit waits on U6's ledger for them.
- **A5 Full-game journeys run `@both`.** The arcade ships for one shared phone; the seven "Full …" journeys carry
  `@smoke @both` (7 extra runs). Everything else follows the default.
- **A6 Hydration marker.** Arcade has no `html[data-hydrated]`. U2 writes "Scenario: App is hydrated before tests
  interact" red first, then sets `document.documentElement.dataset.hydrated = ''` in the root layout's existing
  `onMount` — the only app line in this change. The fixture's `page` waits for it after `goto` and `reload` of an HTML
  page, so no test file needs a wait of its own.
- **A7 Ports.** Unit n uses `PORT=5400+10·n` for every Playwright command (U2 5420 … U10 5500); a run occupies
  `PORT … PORT+workers−1`. Every local `proof:full`, scoped Playwright run and `coverage:e2e` runs under
  `flock /home/Rue/.cache/flow/proof-full.lock` (four repos share the machine) as the foreground command of a background
  job. `emptyServer` keeps `PORT=0` (the OS picks a free port). `workerIndex` grows when a worker is replaced, so a red
  run with many restarts can climb past its range of ten; `assertPortFree` makes that fail loudly instead of sharing a
  server.
- **A9 setTimeout sleeps (Gate 1, all four repos).** The wait guard also flags `setTimeout` used as a sleep
  (`new Promise((r) => setTimeout(r, n))`, in test code or inside `page.evaluate`); `test.setTimeout(…)` and
  `page.clock` are not sleeps. `rg -n setTimeout e2e/` finds 19 hits on 2026-12-09, all `test.setTimeout` budgets
  (`most-likely` 5, `demo` 4, `feud-demo` 3, `look`, `imposter-played`, `duck`, `codes`, `clocktower-node`,
  `clocktower-game`, `clocktower-deck` 1 each), so nothing is replaced; U4, U5 and U6 add none in their files and U9's
  guard holds the line.
- **A8 S18 decision point.** After wave 2 merges, the orchestrator runs the suite once with
  `CI=1 PORT=5400 npx playwright test --grep-invert @nightly --workers=3` under the lock and records wall time and test
  count. The pilot went from ~70 s locally to ~285 s on homelab (×4). If ×4 of the local time is ≤ 400 s, U7 and U8 may
  be split off (S11 edge) and wave 3 shrinks to U9; otherwise both run and stop at their appetite, moving the costliest
  files first.

## Contracts

- **Worker fixture** (U2 creates; read-only afterwards): `e2e/fixtures.ts` exports `test` and re-exports `expect`.
  Worker fixture `server: { port: number; db: string; origin: string }` (`scope: 'worker'`, `auto: true`,
  timeout 60 s): port `workerPort(PORT ?? 4173, workerIndex)`, db `.e2e/<port>.db` (resolved from the repo, also with
  `E2E_APP_DIR`), `assertPortFree`, `removeStaleDb`, `startServer` (`node build` in `E2E_APP_DIR` or the repo, env
  `PORT`, `DATABASE_PATH`, `PROTOCOL_HEADER=x-forwarded-proto`), `waitForHealthy` on `/healthz` with
  `ready: output includes 'Listening on'`. `baseURL` is overridden to `server.origin`. The `page` fixture wraps `goto`
  and `reload` to await `html[data-hydrated]` when the response is `text/html`, and with `E2E_COVERAGE=<dir>` records
  Chromium JS coverage to `<dir>/<testId>-<project>.json` (pilot shape). `scripts/e2e-server.ts` exports the pilot's
  pure helpers `workerPort`, `workerDb`, `removeStaleDb`, `assertPortFree`, `startServer`, `waitForHealthy`.
- **Helpers** (U2 adds to `e2e/helpers.ts`; read-only in waves 2–3): `calm(page)` (reduced motion),
  `stays(read, expected, message?, windowMs = 800)` (polls over the window, fails on the first change; pilot shape),
  `settled(page)` bounded by a frame count instead of `performance.now`. `sharedOrigin()` goes: `deleteSurvey`,
  `seedPlayed` and every other origin-taking helper require the origin (`server.origin` or the `baseURL` fixture).
  Tests open extra pages with `browser.newPage({ ...devices of info.project.use, baseURL })` using the `baseURL`
  fixture, never `info.project.use.baseURL`.
- **Tags** (U2 sets them all; later units keep them on tests they keep): `@phone`, `@both`, `@smoke`, `@nightly`,
  title suffixes. A test that only reads the project name to make names unique drops that read (each worker has its
  own database and a worker serves one project).
- **Smoke list** (U2 tags, `scripts/e2e-tags.test.ts` holds the list; titles without tags): "Scenario: Full Clocktower
  game", "Scenario: Full Codes game", "Scenario: Full Duck game", "Scenario: Full Feud game", "Scenario: Full Imposter
  round", "Scenario: Full Most Likely team game", "Scenario: Full Wavelength game" (these seven `@smoke @both`),
  "Scenario: Tiles for registered games", "Scenario: Roster survives reload", "Scenario: Players API round trip on the
  server", "Scenario: Add, edit and delete an entry", "Scenario: Healthy server", "Scenario: Server starts from any
  working directory" (runs the unpacked tarball). No unit moves or cuts a smoke test.
- **Nightly rule** (U2): a test that calls `setViewportSize` inside a loop over four or more sizes carries `@nightly`;
  the guard detects it statically (rule function on the source, inline samples) and U2 tags what it finds.
- **Component tests** (U3 creates, U7/U8 use, read-only for them): files `src/**/*.component.test.ts` next to the
  component, Vitest project `component` (Chromium), `unit` excludes the pattern. `src/lib/testing/component.ts` is
  setup file and helper in one (pilot shape: `vi.mock` of `$app/navigation`, `$app/forms`, `$app/state`; re-exports
  `render` from `vitest-browser-svelte`; exports `navigation`, `forms`, `appPage`; `beforeEach` clears mocks). A test
  that needs another mock adds `vi.mock` in its own file. A component test that would make the dev server open
  `rues-arcade.db` stubs the fetch or image instead (pilot learning). Shared `src/lib/ui/*` components get their test
  from U8 (`<Component>.component.test.ts`); U7 names its own `<Component>.clocktower.component.test.ts`.
- **Coverage commands** (U3): `npm run coverage -- <vitest filters>` → `coverage/coverage-final.json` (v8, istanbul
  format); `npm run coverage:e2e -- <e2e files>` → sourcemapped build in `.coverage-build/`, run with `E2E_APP_DIR`
  and `E2E_COVERAGE`, → `coverage-e2e/coverage-final.json` mapped to `src/`; `node scripts/coverage-diff.mjs <e2e.json>
  <unit.json>` prints every `src/` line covered by the first and not the second, keyed by the path from `src/` on, exit
  1 if any. Baselines live outside the repo.
- **Ledger** (`openspec/changes/ci-test-overhaul/ledger/U<n>.md`, every unit that changes evidence of a capability it
  does not write): `| capability | requirement | scenario | old proof | new proof or "removed: <reason>" | test (file › name) |`;
  S11 units add `## Coverage`: `| replaced e2e test(s) | e2e lines covered | lost after replacement | verdict |`.
- **Group deltas** (pilot rule): MODIFIED copies the whole requirement from `openspec/specs/<cap>/spec.md`, changes
  proof lines (and THEN clauses only where a cut part goes, e.g. "its looping animation touches only transform and
  opacity"), drops removed scenarios (reason in the ledger); a requirement left with no scenario goes under REMOVED with
  Reason and Migration. `openspec validate ci-test-overhaul --strict` after every delta edit.

## Test disposition

Wave-2 owner trims; "→ U7/U8" marks the files whose single-screen tests move to component tests in wave 3. Cut files
are deleted; their behaviour goes where the last column says. Every kept test keeps its "Scenario:" title.

| e2e file | W2 | end state, where the behaviour goes |
|---|---|---|
| `smoke` | U2 (W1) | deleted; "home loads" is covered by `@smoke` "Tiles for registered games" |
| `look` | U6 | **cut**; overflow, other-origin requests and contrast → `layout-smoke` (axe); 44 px targets retired (S14); fonts, width use and reduced-motion transitions removed; "Motion never blocks input" is `frame` "Primary action dispatches during a transition"; "New copy has no exclamation marks" → a unit test if the markup can be scanned without false positives, else removed with reason |
| `ui-text` | U6 | **cut** (CSS `user-select`); scenarios removed with reason |
| `clocktower-atmosphere` | U4 | **cut** (sky, sun, motion properties); legibility → `layout-smoke` axe contrast |
| `clocktower-night-layout` | U4 | **cut** (Weiter after the circle, circle in one piece, control order as geometry) |
| `frame` | U6 | trim: S14 transitions cut ("Phase change fades out and rises in", "Rapid taps leave at most one outgoing screen", "Reduced motion phase change is instant", "Header wraps on a phone"); header, demo, ending and "Primary action dispatches during a transition" kept, without `performance.now` |
| `deco` | U6 | trim: ambient motion ×2 and "Decoration on every main screen" cut; pitch, badges, art and "hidden and never takes pointer events" kept |
| `pager` | U6 | keep; no test loops over four sizes (they switch between phone and desktop), so none is `@nightly`; "Pager page change is instant under reduced motion" cut |
| `start` | U6 | trim: "Start panel first on phone, right column on desktop" cut; `shot()` calls go |
| `home`, `demo`, `content`, `players`, `players-api`, `roster`, `healthz` | U6 | keep; `shot()` calls go (`healthz` "Proof-full runs e2e on an isolated database" becomes "Each worker gets its own server and database" in U2) |
| `layout-smoke` (new) | U6 | overflow `@both`, other origins, axe on core pages |
| `harness` (new) | U2 (W1) | hydration, `stays`, per-worker server and database |
| `clocktower-day-layout` | U4 | trim: "Last minute warns without blocking" kept, made robust (S14: `runFor`, then poll), loop-animation check dropped; the other four cut |
| `clocktower-day` | U4 → U7 | S14 "Reload keeps the remaining time" polls after the reload; "Circle legible on phone and desktop", "Death on the circle is animated" and the colour probe in "Timer reads Zeit um at zero and never blocks" cut |
| `clocktower-circle` | U4 → U7 | trim: ornament, hand, icon fit cut; seat and public-icon behaviour kept |
| `clocktower-node` | U4 → U7 | trim: ticks, sizes, press spring/ripple, reduced-motion press cut; badges, name/number content, vibrate kept |
| `clocktower-theme` | U4 | trim: theme flash, other-games look, ambient motion, view-transition motion ×2 cut; "Theme only on Clocktower routes", "Navigation without View Transitions", "Back button leaves Clocktower" kept; "Clocktower fonts are self-hosted" → `layout-smoke` other origins |
| `clocktower-day-marks` | U4 → U7 | trim: "Rings stay subtle and outside the nodes" and both death-animation tests cut |
| `clocktower-show` | U4 → U7 | trim: "Centre texts fit the circle" cut; `waitForTimeout` replaced |
| `clocktower-game` | U4 | trim: variant animation ×2 cut; "Full Clocktower game" `@smoke @both`, "Public screen gives nothing away" kept |
| `clocktower-setup` | U4 → U7 | trim: "Five and fifteen seats fit the setup board" cut |
| `clocktower-night` | U4 → U7 | 3 `waitForTimeout` replaced; geometry-only assertions dropped |
| `clocktower-deck`, `-end`, `-vote` | U4 → U7 | geometry-only assertions dropped inside behavioural tests |
| `clocktower-start`, `-session` | U4 | keep (journeys, persistence) |
| `feud` | U5 → U8 | 3 `waitForTimeout` → `stays` or response waits; team-colour and motion checks cut; "Full Feud game" `@smoke @both` |
| `feud-controls`, `-round`, `-setup`, `-prep-cards` | U5 → U8 | trim geometry/CSS |
| `feud-prep`, `-prep-pages`, `-content`, `-demo`, `-history` | U5 | keep (data, pages, demo journey) |
| `imposter`, `imposter-known` | U5 → U8 | trim: screenshots, geometry, reduced-motion-instant cut |
| `imposter-flag`, `-played`, `-inhalte-played` | U5 | keep (persistence) |
| `codes`, `duck`, `most-likely`, `wavelength` | U5 | trim: `shot()` calls, fault/rank motion, reduced-motion-instant and stage-and-rail geometry cut; behaviour and "Full …" journeys kept |

Cut whole: 5 files (`smoke`, `look`, `ui-text`, `clocktower-atmosphere`, `clocktower-night-layout`); trimmed per S10:
~25 files, test by test (keep what a user can do, see or reach; drop CSS values, geometry for its own sake,
durations, motion and screenshots).

## Proof-line assignment (S13)

Every `proof:` line under `openspec/specs/` (421 e2e, 308 unit, 50 manual) is kept or migrated by the unit named here.
Unit and manual lines stay unless they cite a deleted file or test; their owner is the delta writer below.

| capability | e2e / unit / manual | e2e files (wave-2 owner) | delta writer |
|---|---|---|---|
| clocktower | 111 / 67 / 15 | 14 `clocktower-*` files (U4) | U7 |
| feud | 70 / 44 / 2 | 9 `feud-*` + `feud` (U5) | U8 |
| imposter | 21 / 28 / 1 | `imposter*` (U5), `demo` (U6) | U8 |
| codes | 16 / 16 / 1 | `codes` (U5); look rules (A4) | U5 |
| duck | 16 / 22 / 2 | `duck` (U5); look rules (A4) | U5 |
| most-likely | 21 / 19 / 1 | `most-likely` (U5); look rules (A4) | U5 |
| wavelength | 11 / 20 / 0 | `wavelength` (U5), `demo`, `start` (U6) | U5 |
| design-system | 69 / 12 / 10 | `look`, `frame`, `deco`, `ui-text`, `home`, `pager` (U6); `clocktower-theme`, `-atmosphere`, `-game` (U4); `feud*`, `imposter`, `codes`, `duck`, `wavelength` (U5) | U9 |
| catalogue | 24 / 3 / 0 | `home`, `deco`, `start` (U6), `clocktower-start` (U4) | U9 |
| content-store | 15 / 32 / 0 | `home`, `pager`, `content`, `start`, `demo` (U6), `feud-content` (U5) | U9 |
| demo | 8 / 3 / 1 | `demo` (U6), `clocktower-start` (U4), feud/most-likely demos (U5) | U9 |
| game-engine | 11 / 9 / 0 | `start`, `frame` (U6), `imposter` (U5), `clocktower-start` (U4) | U9 |
| roster | 15 / 17 / 0 | `roster`, `start`, `players` (U6), `clocktower-start` (U4) | U9 |
| players | 11 / 7 / 0 | `players`, `players-api` (U6) | U9 |
| harness | 0 / 0 / 6 | — | planning |
| release | 2 / 4 / 9 | `healthz` (U6) | planning (+U10 bump) |
| sound | 0 / 5 / 2 | — | untouched |

## Risks / Trade-offs

- [R1 Shared homelab host, 3 workers per repo] → P11 fallback; S18 measured per repo, not concurrently.
- [R2 Appetite] → A8 decision point; U7/U8 move the costliest files first and stop at appetite; the rest is split off.
- [R3 Per-worker isolation exposes hidden coupling] → the suite already ran in parallel on one shared DB, so coupling
  is mostly name collisions; U2 runs the whole suite at 3 workers and the shared-data files with `--repeat-each=3`.
- [R4 Component deps vs vitest 5.0.5] → U3 spike in wave 1 (pilot resolved the same versions: vitest-browser-svelte
  3.1.0, @vitest/browser-playwright 5.0.5); fallback P12.
- [R5 Clocktower and Feud screens may need more than `$app/*` mocks (localStorage session, sound, roster store)] →
  U7/U8 render the phase component with a state prop and stub what it imports in their own test files; a screen that
  can't render that way stays e2e and is listed in the ledger.
- [R6 Desktop default drops phone coverage on a phone-first app] → A5 keeps the full journeys on both; layout smoke
  runs `@both`; `@phone` stays on every touch or posture test.
- [R7 Release 0.7.5 redeploys] → the tarball changes by one layout line; the deploy is the usual bump PR in
  Homelab-Managment, reviewed by Rue.

## Migration Plan

Merge with `ship: merge`, then the post-merge checklist below. Rollback is a revert of the merge plus a 0.7.6 patch if
0.7.5 was published; no data or schema is involved.

## Post-merge checklist

Not build units. The orchestrator (or Rue) runs them after the merge, in order; the verifier copies this list into
`verification.md`. Each ⚠ step leaves the machine and needs Rue's go; `git push` is Rue's (hand her the line).

1. Read-only: the push run of `ci.yml` on the merge commit is green and shows `checks / build-and-test` on
   `ubuntu-24.04` with a `release-tarball` artifact:
   `gh run list --repo Rue-Asha/Rues-Arcade --workflow ci.yml --event push --commit <merge-sha> --json databaseId,conclusion`.
2. ⚠ S17 tag: `git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade fetch origin && git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade tag -a v0.7.5 <merge-sha> -m v0.7.5`,
   then Rue runs `! git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade push origin v0.7.5`. Watch:
   `gh run watch $(gh run list --repo Rue-Asha/Rues-Arcade --workflow release.yml --limit 1 --json databaseId --jq '.[0].databaseId') --repo Rue-Asha/Rues-Arcade --exit-status`
   — `check-tag`, `publish`, `bump` green; `gh release view v0.7.5 --repo Rue-Asha/Rues-Arcade` lists
   `rues-arcade-0.7.5.tgz` and `.sha256` ("Release v0.7.5 published"). If `check-tag` does not find the push run, that is
   a ship-time fixer finding (S1 edge).
3. ⚠ S9 dispatch: `gh workflow run nightly.yml --repo Rue-Asha/Rues-Arcade --ref main`, then `gh run watch` on it;
   green (Arcade has no `@nightly` tests, so the nightly runs the same set as a PR; "Nightly ran green once").
4. Read-only: `gh api repos/Rue-Asha/Rues-Arcade/rulesets/24514889 --jq '[.rules[].type]'` returns
   `["deletion","non_fast_forward","pull_request"]` ("No ruleset needs changing"; S16 n/a).
5. Read-only S18, after 5 PR runs on homelab that did not overlap the other three repos' PR runs: per run
   `gh run view <id> --repo Rue-Asha/Rues-Arcade --json jobs --jq '.jobs[] | select(.name|test("build-and-test")) | .steps[] | select(.name|test("e2e")) | [.startedAt,.completedAt]'`;
   median of the e2e step ≤ 400 s, p90 of the whole run ≤ 20 min ("PR e2e step is under 400 seconds"). Above: next
   lever is the split-off S11 moves, then P11 (`workers: 2` in CI).

## Open Questions

None. Gate 1 (2026-12-09) accepted A5, A6, the S11 split to Clocktower, Feud and Imposter, the S5 edge correction
(A7) and leaving the shared-DB learnings in AGENTS.md as they are; it added A9.

## S11 spike result

Resolved; P12's fallback (node project with `svelte/server`) was not needed.

- Versions (lockfile): `vitest` 5.0.5 (range `^5.0.5`, unchanged: no Vitest upgrade), `@vitest/browser-playwright` 5.0.5 (`^5.0.5`),
  `@vitest/coverage-v8` 5.0.5 (`^5.0.5`), `vitest-browser-svelte` 3.1.0 (`^3.1.0`, peer on vitest accepts 5), with
  `@playwright/test` / `playwright-core` 1.64.1 and Chromium already installed.
- Config (`vite.config.ts`, pilot shape): `test.projects` = `unit` (node, `src/**/*.test.ts` + `scripts/**/*.test.ts`,
  excluding `src/**/*.component.test.ts`) and `component` (`src/**/*.component.test.ts`, setup file
  `src/lib/testing/component.ts`, `browser: { enabled, headless, provider: playwright(), instances: [chromium] }`);
  `extends: true` so both inherit the Kit plugin and its `$app/*` aliases.
- Run time: the three probe scenarios take ~0.9 s of test time; the whole `vitest run` (54 files, 503 tests) takes
  ~5 s wall including browser start, `npm run proof` ~41 s. The probe's transition scenario ends on
  `expect.element(...).not.toBeInTheDocument()` and the `onoutroend` callback, no fixed wait.
- The lockfile moved no existing package; `@vitest/browser-playwright` equals `vitest` and is guarded by "Component packages follow vitest".
