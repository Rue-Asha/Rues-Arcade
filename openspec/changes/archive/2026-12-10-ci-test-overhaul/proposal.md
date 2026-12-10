## Why

The e2e suite is agent-written from openspec scenarios and was never reviewed, and it dominates CI: the PR e2e step
median on the homelab runner is ~1610 s (~1055 s on a push to `main`). Every test runs in both the `phone` and the
`desktop` project (888 runs), all workers share one server and one database, there is no retry, no trace and no report
artifact, and seven tests sleep with `waitForTimeout`. When the four `tickets-pointer` PRs ran at once on 2026-12-09
each went red at 2–2.5× its normal time, so Rue can't tell a flake from a break. `main` is green.

This is the Rues-Arcade rollout of the Creative-Archive pilot (PR #17, follow-ups in PR #19, merge 22beba3); scope.md
is shared with Life-Manager, Notes-Archive and Rues-Cooking-Hub, and the pilot's decisions are reused, not re-decided.

## What Changes

- **Check name (S1).** `ci.yml`'s caller job `ci` → `checks`, `gate.yml`'s job → `build-and-test`: the check becomes
  `checks / build-and-test`. File names, the `release-tarball` artifact, the `security-baseline` job and `release.yml`
  stay (`check-tag` finds the push run by `--workflow ci.yml`, not by job name).
- **Diagnosis (S2, S3).** CI retries a failed test once with `trace: 'retain-on-failure'`, 3 workers (2 locally); a
  test green on retry is flaky, not red. A red gate or nightly run uploads `playwright-report/` and `test-results/`.
- **One server and database per worker (S4, S5).** A worker-scoped auto fixture in `e2e/fixtures.ts` replaces
  `webServer`: port `PORT + workerIndex`, database `.e2e/<port>.db`, pure helpers in `scripts/e2e-server.ts`. CI pins
  `PORT=4700`; local build units use `5400 + 10·n`.
- **No fixed waits (S6).** The 7 `waitForTimeout` calls and every `Date.now` / `performance.now` leave `e2e/`, and
  `setTimeout` sleeps are banned too (none today; the 19 `test.setTimeout` budgets are not sleeps); tests
  wait for `html[data-hydrated]` (set by the root layout, one line) and `calm(page)` turns motion off where motion is
  not under test. The ~37 `page.clock` uses stay. A guard keeps it that way.
- **One project per test (S7, S8).** Desktop by default, `@phone` / `@both` by title tag, `@smoke` on the critical
  journeys and the tarball test, `@nightly` on long matrices; PR and push runs skip `@nightly`. A tag guard reads the
  real suite. **BREAKING (suite):** ~440 test runs stop running twice.
- **Nightly (S9).** `nightly.yml` (cron 03:47 and `workflow_dispatch`, `homelab-check`, `PORT=4700`) runs everything.
- **CSS, geometry, motion and screenshot e2e are cut (S10).** `look`, `ui-text`, `clocktower-atmosphere` and
  `clocktower-night-layout` go whole; ~20 more files are trimmed to their behaviour; `smoke.test.ts` gives way to
  `@smoke` tags. `e2e/layout-smoke.test.ts` (overflow on phone and desktop, `@axe-core/playwright` on core pages)
  replaces them; axe findings are excluded per rule and selector with a reason, not fixed in app code.
- **Component tier (S11).** `vitest-browser-svelte` + `@vitest/browser-playwright` in lockstep with vitest 5.0.5, a
  `component` Vitest project, `src/lib/testing/component.ts` mocking `$app/*`; single-screen behaviour of Clocktower,
  Feud and Imposter moves down to it. An e2e file goes only after its replacement is green and coverage shows no loss.
- **Coverage evidence (S12).** `npm run coverage`, `npm run coverage:e2e`, `scripts/coverage-diff.mjs`; before/after
  in `coverage.md`. Not a CI gate.
- **Specs follow tests (S13).** Every `proof:` line is kept or moved to `unit` / `component` / `e2e ("<name>")` /
  `manual`; CSS- and geometry-only scenarios are removed with a reason. `openspec/config.yaml` gains the `component`
  tier (done at planning).
- **Today's reds (S14).** `clocktower-day` "Reload keeps the remaining time" and `clocktower-day-layout` "Last minute
  warns without blocking" advance the fake clock and then poll; `frame.test.ts` transitions and `look.test.ts` 44 px
  targets are cut with S10.
- **Docs (S15).** New `docs/release.md` (check name, ruleset JSON with integration_id 15368, tag → publish path,
  runner/port note, post-merge checklist); `AGENTS.md` `## Harness` gains the pilot's e2e paragraph.
- **Release (S17).** Patch bump 0.7.4 → 0.7.5 in the PR; after merge `v0.7.5` is tagged and the release run watched.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `harness`: proof-full on per-worker databases; e2e projects, tags and isolation replace "E2E runs each check once per
  viewport"; the look walk requirement goes with `look.test.ts`; failure diagnosis, condition waits, tags and tiers,
  component tests, lowest-tier rule and coverage evidence are added (written at planning).
- `release`: the check `checks / build-and-test`, report upload, `@nightly` skip and `PORT` pin; the nightly workflow;
  the release runbook; the harness declaration with its e2e paragraph; "Version 0.7.1" → "Version 0.7.5" (written at
  planning).
- Proof lines and removed scenarios, written by the unit that last moves the tests (tasks.md names the owner):
  `codes`, `duck`, `most-likely`, `wavelength` (U5); `clocktower` (U7); `feud`, `imposter` (U8); `design-system`,
  `game-engine`, `catalogue`, `content-store`, `demo`, `roster`, `players` (U9). `sound` has no e2e proof and is
  untouched.

## Impact

- Test infrastructure: `playwright.config.ts`, new `e2e/fixtures.ts`, `e2e/helpers.ts`, every `e2e/*.test.ts`,
  `e2e/clocktower-session.ts`, `e2e/walks/*.ts`, `vite.config.ts` (`unit` + `component` projects, coverage), new guards
  and helpers under `scripts/`, component tests next to the Clocktower, Feud and Imposter components.
- CI: `ci.yml`, `gate.yml`, new `nightly.yml`, new `.github/actionlint.yaml`; `release.yml` untouched.
- App code: one line in `src/routes/+layout.svelte` (`html[data-hydrated]` on mount, S6), written after its red test.
- Dependencies (dev only): `vitest-browser-svelte`, `@vitest/browser-playwright`, `@vitest/coverage-v8`,
  `@axe-core/playwright`, a V8-to-istanbul converter if the coverage script needs one.
- Docs: new `docs/release.md`, `AGENTS.md`, `README.md`, `openspec/config.yaml`.
- Version 0.7.5: the release redeploys through Homelab's bump PR with only the one-line layout change.

## Non-Goals

- Rulesets for Rues-Arcade (its `main` ruleset 24514889 requires no checks; a ruleset that requires
  `checks / build-and-test` is the general rulesets follow-up, ⚠ live, per-repo go). S16 does not apply here.
- The flow-skill chore in `~/.agents` that encodes the pilot's test rules.
- Rue-Asha.github.io, Homelab-Managment (the runner port scheme `4173+index` in one namespace), Design-System and the
  shared `ci` repo; `gate.yml` and `nightly.yml` stay local copies.
- From the pilot: splitting `build-and-test` into jobs, visual regression, mutation testing, upgrading
  Svelte/Vite/Vitest (component deps follow vitest in lockstep only), npm and browser caching, editing archived spec
  copies, narrowing PR runs to `@smoke`.
- App code changes beyond what a red behavioural test proves broken (the `data-hydrated` line has its red test first).
- The open `tickets-pointer` and dependabot PRs; they are re-run or rebased after this change.
- Moving Codes, Duck, Most Likely and Wavelength e2e to the component tier (their e2e are only tagged, cleaned and
  trimmed here); further moves are split off if S18 needs them.

## Appetite

About a week of this repo's share of the 1–2 week rollout, four build waves; over it, the S11 moves stop once S18 can be
met and the rest is split off.

## Done criteria

- [ ] PRs show `checks / build-and-test`; `playwright.config.ts` has `retries: 1` in CI; a red run carries the
      `playwright-report` artifact with `playwright-report/` and `test-results/`.
- [ ] `e2e/fixtures.ts` gives each worker its own port and `.e2e/<port>.db`; `rg 'waitForTimeout|networkidle|Date\.now|performance\.now' e2e`
      has no hits and the guard finds no `setTimeout` sleep; every e2e test is desktop-only or tagged, and `scripts/e2e-tags.test.ts` is red on an untagged
      phone test.
- [ ] `nightly.yml` has been dispatched once on `main` and finished green.
- [ ] The suite is green: the two S14 timer tests pass, the `frame` transition and `look` 44 px checks are gone,
      local `npm run proof:full` passes, and the change's PR run is green.
- [ ] `docs/release.md` names `checks / build-and-test`; `v0.7.5` is tagged and its release run (check-tag, publish,
      bump) is green.
- [ ] `coverage.md` shows before/after for every e2e file replaced by component tests; `openspec validate
      ci-test-overhaul --strict` passes and Verify reports 0 scenario gaps.
- [ ] After merge, the PR e2e step median is ≤ 400 s over 5 PRs on homelab and the run p90 ≤ 20 min (manual,
      `gh run view` timings, not while the four repos' PRs run at once).
