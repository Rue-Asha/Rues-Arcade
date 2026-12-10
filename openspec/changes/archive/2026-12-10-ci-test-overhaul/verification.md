verified-at: 184dc36

# Verification: ci-test-overhaul

## Layer 1: `PORT=5330 VITEST_MAX_WORKERS=4 npm run proof:full` (exit 0)

```
Test Files  77 passed (77)
     Tests  666 passed (666)   (unit + component)
  261 passed (6.1m)            (Playwright, desktop)
```

## Layer 2: spec coverage

Scenarios: 353. unit 132 passed, component 102 passed, e2e 73 passed, manual 46. Gaps: 0.
Every named test (scenario title or the name in the proof line) appears as passed in the run output.

| Capability | passed (unit/component/e2e) | manual | gaps |
|---|---|---|---|
| catalogue | 6 | 0 | 0 |
| clocktower | 132 | 15 | 0 |
| codes | 6 | 0 | 0 |
| design-system | 40 | 9 | 0 |
| duck | 2 | 0 | 0 |
| feud | 50 | 2 | 0 |
| game-engine | 6 | 0 | 0 |
| harness | 42 | 9 | 0 |
| imposter | 10 | 0 | 0 |
| most-likely | 2 | 0 | 0 |
| release | 11 | 11 | 0 |

### Manual rows

| Capability | Scenario | proof |
|---|---|---|
| clocktower | Circle look approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Show-bar placement approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Show texts and marks approved | manual (visual and handling judgement at Gate 2) |
| clocktower | Day clock emphasis approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Vote sweep approved | manual (motion judgement at Gate 2) |
| clocktower | End reveal by team approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Deck carries the presentation's content | manual (content comparison by Rue at Gate 2) |
| clocktower | Sheet in the look of the PDF | manual (visual judgement at Gate 2) |
| clocktower | Distribution readable at a glance | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Circle and information in one piece approved | manual (layout judgement at Gate 2) |
| clocktower | Day facts legible | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Voting slide like the game | manual (motion judgement at Gate 2) |
| clocktower | Seat nodes approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| clocktower | Seat taps feel responsive | manual (touch and vibration need real hardware) |
| clocktower | Day screens of round 2 approved | manual (visual and motion judgement at Gate 2) |
| design-system | Look approved on screenshots | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| design-system | Phase motion approved on a real device | manual (motion feel is a visual judgement that screenshots cannot carry, at Gate 2) |
| design-system | Decorated screens approved on screenshots | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| design-system | New copy reads neutral and grown-up | manual (tone is a judgement call, at Gate 2, on the verifier's screenshots) |
| design-system | New games' screens approved on screenshots | manual (visual and tone judgement at Gate 2, on the verifier's screenshots) |
| design-system | In-game screens approved on screenshots | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| design-system | Clocktower look approved on screenshots | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| design-system | Atmosphere approved | manual (visual judgement at Gate 2, on the verifier's screenshots) |
| design-system | Transitions feel smooth | manual (motion feel is a visual judgement, at Gate 2) |
| feud | Feud cues sound right | manual (audio judgement on a real device at Gate 2) |
| feud | Feud screens approved on screenshots | manual (visual and tone judgement at Gate 2, on the verifier's screenshots) |
| harness | Proof prints test names and passes | manual (infrastructure; proven by running it — its output is the evidence every other unit relies on) |
| harness | Proof fails on a failing check | manual (infrastructure; proven by running it once with a deliberately failing test during U1) |
| harness | The suite is green side by side on three workers | manual (one-off suite property: the runs are recorded in U2's report and read at Gate 2) |
| harness | The component project stays under a minute | manual (timing; read from the proof output at Gate 2) |
| harness | A replaced e2e test is deleted only after its replacement covers it | manual (cross-file evidence; Verify's scenario table and `coverage.md`, read at Gate 2) |
| harness | Journeys stay end to end | manual (suite structure; read from the proof:full list output at Gate 2) |
| harness | Every scenario of the change names a passing test | manual (Verify's Layer 2 table in `verification.md`) |
| harness | Unit and component coverage per file | manual (measurement tool; run once at Gate 2) |
| harness | E2E client coverage comes from a sourcemapped measurement build | manual (needs a full build and e2e run; its output is in `coverage.md`) |
| release | CI is green on the change's PR | manual (runs on GitHub; the change's own PR shows the checks green) |
| release | A red CI run has a downloadable trace | manual (runs on GitHub; read from the first red run after the change, otherwise from the workflow at Gate 2) |
| release | Push to main runs on a GitHub-hosted runner | manual (runs on GitHub after merge; the run's job page shows the runner) |
| release | Superseded PR run is cancelled | manual (runs on GitHub; seen when a fixer pushes to the change's PR, otherwise read from the concurrency block) |
| release | Gate builds once | manual (CI log; read on the change's PR run) |
| release | PR e2e step is under 400 seconds | manual (post-merge measurement over 5 PRs; read-only `gh run view` timings) |
| release | No ruleset needs changing | manual (read-only API call at Gate 2; S16 does not apply to this repo) |
| release | Harness declared with merge and tag policy | manual (documentation; checked by reading the file at Gate 2) |
| release | Release v0.7.5 published | manual (runs on GitHub after the ship-time tag push; post-merge checklist) |
| release | Nightly ran green once | manual (runs on GitHub; `gh workflow run nightly.yml` after the merge, post-merge checklist) |
| release | Runbook lists the post-merge steps | manual (documentation; checked by reading the file at Gate 2) |

## Manual checklist (Gate 2)

- Visual/motion/tone rows (clocktower, design-system, feud screens): run `npm run dev`, look at `test-results/shots/` and the screens; feud cues and seat-tap vibration need a real device.
- Harness rows: read from this file, `coverage.md` and the proof output (see the proof output).
- Release rows: GitHub-side or post-merge (PR CI green, trace artifact, runner, cancel, build-once, PR e2e < 400s, ruleset read, v0.7.5 release, nightly run, runbook).

## Changes vs round 1

- Manual rows unchanged (46); only the wording of "Feud screens approved on screenshots" changed.
- Layer 2 now includes the design-system "Outcome counts up to +N" proof, the reworded WHEN/proof lines, the renamed Setup component test, and the @both tags on layout-smoke and content tests; all pass.

## Diffstat vs origin/main

```
 140 files changed, 9516 insertions(+), 8322 deletions(-)
```

Screenshots: `test-results/shots/` (written by this run).

Round 3 (closing): after the last fix commit 184dc36 (one component test) the full `PORT=5330 VITEST_MAX_WORKERS=4 npm run proof:full` ran again on that tip: exit 0, 77 files / 666 unit and component tests passed, 261 e2e passed (4.9 min), no flakes. Layer 2 is unchanged from round 2 (353 scenarios, 0 gaps, 46 manual); the new test carries no `Scenario:` title.

## Review

Fresh-context review, two rounds. No correctness bugs in either.

Round 1 (diff origin/main...flow/ci-test-overhaul), 17 findings, all fixed in 9ab4f9f, 8baf0c2, e488ae8, eb3b8b6:
- Lost behaviour assertions restored, each broken on purpose and watched red: steal Handoff names the stealing team, end-screen row team classes, exact winner and history text, Space on the focused seat, Wavelength target gone after release, input accepted while a Feud tile flips.
- Inhalte CRUD runs on both projects again (imposter_pairs on phone, wavelength_spectra on desktop).
- New Outcome.component.test.ts proves "Outcome counts up to +N" with motion allowed; the e2e tests run under reduced motion and prove the verdict and final value.
- In-spec `**Reason**` lines added for dropped scenarios (clocktower 26, feud 15, imposter 1) and for SHALLs left without a scenario; Feud screenshot approval names the verifier's screenshots; WHEN rewordings match the tests.
- design.md: Arcade has no @nightly tests, the nightly workflow runs the same set as a PR. Axe and foreign-origin tests now also run on the phone project.

Round 2 (scoped to the fix commits), 1 finding, fixed in 184dc36: the Feud flip test could not fail when input is blocked during a flip. It now polls the flip, asserts the buttons are enabled before each click, clicks with a short timeout, and was mutation-checked (button disabled during the flip: red).

Open at Gate 2: 46 manual rows (look, motion, tone, real device), the 26 dropped Clocktower scenarios (reasons now in the spec; "Night navigation is the last group of controls" is a control-order test the reviewer called doubtful, restore it as a component test if wanted), S10 candidates listed in the unit reports, host.ts and scenes.ts duplicate some e2e walk helpers, release 0.7.5.
