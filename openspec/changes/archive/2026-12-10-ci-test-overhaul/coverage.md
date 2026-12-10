# Coverage report: replaced e2e tests

Merged from the `## Coverage` sections of `ledger/U7.md` and `ledger/U8.md` (S12) and the scenario tables of `ledger/U4.md`,
`U5.md` and `U6.md`. Client coverage only; server-side code is judged by the scenario mapping in the ledgers.

Method. Baseline: `npm run coverage:e2e -- <file>` on the unchanged e2e file (`PORT=5470` in U7, `PORT=5180` in U8). Replacement:
`npm run coverage -- <component files>`. An e2e run also loads the layout, the play route, the stores and every game's demo,
which a component test does not render, so "not covered by the replacement" is large and no measure of loss. The figure that
counts is the baseline lines that neither the replacement nor the retained e2e files cover. Both units measured on their own
branch against the e2e files of the other units in their old state, and the retained run is a subset of the suite (U7: the
Clocktower files and `layout-smoke`; U8: the Feud and Imposter files and `demo`), not a whole-suite run on the merged tree.

## U7: Clocktower tests moved to component tests

| replaced e2e file | e2e lines covered | not covered by the replacement | also not covered by the retained e2e | verdict |
|---|---|---|---|---|
| `clocktower-day` (17 tests) → `day.component.test.ts`, `PlayHeader.clocktower.component.test.ts` | 2106 | 1054 | 4 | no lost code line |
| `clocktower-night` (18) → `night.component.test.ts` | 2349 | 1142 | 27 | no lost code line |
| `clocktower-setup` (16) → `setup.component.test.ts` | 2179 | 1116 | 4 | no lost code line |
| `clocktower-day-marks` (3) → `marks.component.test.ts` | 1730 | 1012 | 0 | none lost |
| `clocktower-deck` (4) → `deck.component.test.ts` | 2125 | 1125 | 8 | no lost code line |
| `clocktower-vote` (6) → `vote.component.test.ts` | 1900 | 1050 | 4 | no lost code line |
| `clocktower-node` (4) → `node.component.test.ts` | 1832 | 1051 | 0 | none lost |
| `clocktower-show` (5) → `show.component.test.ts` | 1882 | 1028 | 8 | no lost code line |
| `clocktower-circle` (2) → `circle.component.test.ts` | 1858 | 1037 | 0 | none lost |
| `clocktower-end` (4) → `end.component.test.ts` | 1757 | 1219 | 0 | none lost |

The retained suite is 4136 lines in 105 source files; 37 tests passed and two timed out under load 60 ("Deck closes to the
start screen" and the `layout-smoke` accessibility test), and neither lost a line. The 41 distinct lines in the fourth column are
structure lines: a function header, its closing brace or a `<script>` tag. The e2e converter counts a line as covered when any
byte on it ran, the vitest v8 report counts statements, and the body of each of these functions is covered. The ledger lists
them by file.

## U8: Feud and Imposter tests moved to component tests

| replaced e2e file | e2e lines covered | not covered by the replacement | lost after replacement and the retained e2e | verdict |
|---|---|---|---|---|
| `feud` (trimmed from 17 to 8 tests) | 2614 | 1813 | 2 (`engine.ts` 195 and 198, header and brace of `undo`) | covered; the body is covered by "Feud undo fixes a mistap" |
| `feud-round` (trimmed to "Feud result uses the Outcome") | 2192 | 1437 | 0 | covered |
| `feud-setup` (trimmed to the six lobby and start gates) | 1781 | 1468 | 2 (`Setup.svelte` 36 and 43, header and brace of `shuffle`) | covered; the body is covered by "Feud tap moves a player and Mischen keeps all players" |
| `feud-prep-cards` (deleted) | 1556 | 1290 | 0 | covered |
| `imposter` (trimmed from 6 to 4 tests) | 1998 | 1615 | 0 | covered |
| `imposter-known` (trimmed to "Imposter later round shows earlier records") | 2019 | 1629 | 0 | covered |

The four lost lines are function headers and braces, the same artefact as in U7. The Feud and Imposter files held 65 passing
tests in the retained run.

## S10 cuts: CSS, geometry and motion

These tests were removed without a component replacement. Each ledger holds one row per scenario with the test name; the
column on the right says what asserts the behaviour that is left.

| unit | what was cut | what covers it now |
|---|---|---|
| U4, Clocktower | Seat, board and sheet geometry (44 px, overlap, sideways scroll, font sizes), the night and day layout files, centred text, day facts box, timer and clock emphasis, circle ornament and ticks, press, death and deck motion, theme and atmosphere files (view transitions, ambient motion, sky layers, background pixels), the font checks, three first-viewport tests | The behaviour half of each test stays in `clocktower-*` (numbers, names, accessible labels, the day timer reading "Zeit um", the sweep angles, the reveal text); fonts from another origin and overflow are in `layout-smoke`; the theme attributes are in "Theme only on Clocktower routes" |
| U5, Games | Rounds picker, prep card and grid, fault and undo looks, peek under reduced motion, handoff colour, board on a phone, motion on transform and opacity, reduced-motion-instant for six games, stage and rail frame, Handoff and Reveal markup, outcome and burst animation properties, scoreboard rank motion, fault motion | The journeys "Full Wavelength game", "Full Codes game" and the Feud, Duck and Most Likely journeys, the shown and hidden reveal text, the count-up end value, the sorted rail and the acting marker, the Handoff heading that names the next player or team |
| U6, Shell | Touch target sizes, phase-transition durations, ambient motion and decoration presence, font use, `user-select` values, header wrap and start panel order on a phone, pager and reduced-motion instants, the look walk (`look.test.ts`) and the screenshot helper | Overflow, other origins and axe on the core pages (`layout-smoke`), contrast in `tokens.test.ts`, neutral copy in `copy.test.ts`, "Primary action dispatches during a transition" |

Screenshot scenarios ("Look approved on screenshots" and the like) stay manual; their evidence is the verifier's screenshots,
and `shot()` and `test-results/shots/` are gone.

## Run time, before and after

| | before | after |
|---|---|---|
| e2e runs, phone | 444 | 17 |
| e2e runs, desktop | 444 | 241 |
| e2e runs, total | 888 | 258 |
| e2e files | 50 | 40 |
| `@nightly` runs | none | none |
| CI e2e step, `homelab-check` median | about 1610 s | not measured until the post-merge check |
| local wall time, `CI=1`, 3 workers, `--grep-invert @nightly` | not measured | 233 s (3.9 min, 258 passed) |

The after counts come from `npx playwright test --list`, which gives the same 258 with and without `--grep-invert @nightly`
because no Arcade test carries `@nightly`. The local wall time is one run on a machine at a load of about 13, so it is an upper
bound. The post-merge check is the e2e step median over 5 PRs in `proposal.md`.
