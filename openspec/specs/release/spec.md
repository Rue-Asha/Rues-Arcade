# release Specification

## Purpose
TBD - created by archiving change party-games-rebuild. Update Purpose after archive.
## Requirements
### Requirement: CI workflow
`.github/workflows/ci.yml` (workflow `ci`) SHALL run on `pull_request` targeting `main` only and never on `push`, with `contents: read`, and run the picker first (job `pick`, `Rue-Asha/ci` `picker.yml` pinned by commit SHA with the App secrets `RUNNER_PICKER_APP_ID` and `RUNNER_PICKER_APP_KEY`) and call `.github/workflows/gate.yml` from its job `checks`, which declares `needs: pick` and `if: ${{ !cancelled() }}` and passes the runner `${{ needs.pick.outputs.runner || '"ubuntu-24.04"' }}`, so a pick that fails or is lost still runs the check, on `ubuntu-24.04`; the gate's job `build-and-test` SHALL be the check `checks / build-and-test`. Its concurrency group SHALL be `ci-${{ github.event.pull_request.number }}` with `cancel-in-progress: true`: a newer push to a pull request cancels that PR's running check and runs for different PRs do not cancel each other. The gate SHALL pin `PORT=4700` for the e2e workers, run `npm run check`, `npm run package`, `npm run test:unit`, verify the tarball's sha256, run every e2e test except `@nightly` against the unpacked tarball (`E2E_APP_DIR`) with the `list` and `html` reporters, and upload `playwright-report/` and `test-results/` only when a step fails; it SHALL NOT upload the tarball, because `release.yml` builds its own. The app SHALL be built exactly once per gate run. The file names `ci.yml`, `gate.yml`, `release.yml` and the `security-baseline` job SHALL stay. `ci.yml` SHALL call the `Rue-Asha/ci` security-baseline workflow pinned by commit SHA, without `needs: pick` and without a runner input, so it always runs on GitHub-hosted. The fleet requirement `Callers use the pick result for checks and never for releases` in Homelab-Managment's change `ci-overhaul` (`runner-picker`) holds the shared text. Every `uses:` SHALL be pinned to a full commit SHA with the version in a comment, every `actions/checkout` SHALL set `persist-credentials: false`, and no dependency cache SHALL be used. The fleet requirements `No CI workflow runs on push to main` and `The gate still tests the packaged tarball and uploads nothing for releases` in Homelab-Managment's change `ci-overhaul` (`ci-fleet`) hold the shared text.

#### Scenario: Workflow actions are pinned to commit SHAs
- **WHEN** every workflow file under `.github/workflows/` is read
- **THEN** the files are `ci.yml`, `gate.yml`, `nightly.yml` and `release.yml`, each `uses:` of a remote action or workflow ends in `@<40 hex chars> # v…`, each `actions/checkout` step sets `persist-credentials: false`, and no step uses a `cache:` input
- **proof:** unit

#### Scenario: The check is named checks / build-and-test
- **WHEN** `ci.yml` and `gate.yml` are read
- **THEN** `ci.yml` is named `ci` and its job `checks` calls `./.github/workflows/gate.yml`, its `security-baseline` job is unchanged, and the gate's only job has id and name `build-and-test`; no job is named `ci` any more
- **proof:** unit

#### Scenario: Check jobs wait for the pick
- **WHEN** `ci.yml` and `nightly.yml` are read
- **THEN** their `pick` job calls `picker.yml` pinned by commit SHA with the two App secrets, every heavy check job (`checks`, `nightly-e2e`) declares `needs: pick` and `if: ${{ !cancelled() }}` and takes its runner from `needs.pick.outputs.runner || '"ubuntu-24.04"'`, the `security-baseline` call has no `needs: pick` and no runner input, and `release.yml` has no `pick` job and no reference to `needs.pick`, and the `pick` job of `ci.yml` and `nightly.yml` grants itself `contents: read` and `actions: read`, which the picker's own job requests
- **proof:** unit

#### Scenario: A pick job that fails still runs the checks
- **WHEN** the `pick` job fails or is lost before it sets an output
- **THEN** `checks` and `nightly-e2e` still run, on `ubuntu-24.04`, because of the `!cancelled()` condition and the fallback expression
- **proof:** unit; manual (a cancelled or failed pick on a live PR after rollout)

#### Scenario: CI triggers on pull requests only
- **WHEN** `ci.yml` is read
- **THEN** its `on:` has `pull_request` with `branches: [main]` and no `push`, and its concurrency group is `ci-${{ github.event.pull_request.number }}` with `cancel-in-progress: true`
- **proof:** unit

#### Scenario: The gate uploads no release tarball
- **WHEN** `gate.yml` is read
- **THEN** it runs `npm run package`, `sha256sum -c` and e2e with `E2E_APP_DIR`, and no step uploads an artifact named `release-tarball`
- **proof:** unit

#### Scenario: A failed run uploads the report and traces
- **WHEN** `gate.yml` is read
- **THEN** the e2e step asks Playwright for the `list` and `html` reporters, and after it a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A green run uploads no report
- **WHEN** `gate.yml` is read
- **THEN** the report upload step's only condition is `failure()`, so a green run skips it, and no other step uploads `playwright-report/` or `test-results/`
- **proof:** unit

#### Scenario: PR runs skip nightly tests
- **WHEN** `gate.yml` is read
- **THEN** its e2e step runs the suite with `--grep-invert @nightly` and no other filter
- **proof:** unit

#### Scenario: CI pins the e2e port
- **WHEN** `gate.yml` and `nightly.yml` are read
- **THEN** both set `PORT` to `4700` for the job that runs e2e
- **proof:** unit

#### Scenario: CI is green on the change's PR
- **WHEN** the change's pull request is opened on GitHub
- **THEN** the `checks / build-and-test` check and the `security-baseline` jobs pass and no `release-tarball` artifact is uploaded
- **proof:** manual (runs on GitHub; the change's own PR shows the checks green)

#### Scenario: A red CI run has a downloadable trace
- **WHEN** a CI run of this repo goes red in the e2e step
- **THEN** its run page offers the `playwright-report` artifact, and the trace of the failed test opens in the Playwright trace viewer
- **proof:** manual (runs on GitHub; read from the first red run after the change, otherwise from the workflow at Gate 2)

#### Scenario: Superseded PR run is cancelled
- **WHEN** a second commit is pushed to a pull request branch while its `ci` run is still running
- **THEN** the earlier run ends as cancelled and the new run starts
- **proof:** unit ("Scenario: CI triggers on pull requests only" asserts the group and `cancel-in-progress: true`); manual (proven by pushing twice to a PR)

#### Scenario: Gate builds once
- **WHEN** the gate job runs
- **THEN** its log shows exactly one `vite build` before the e2e step
- **proof:** manual (CI log; read on the change's PR run)

#### Scenario: PR e2e step is under 400 seconds
- **WHEN** the e2e step durations of the first 5 PR runs on the homelab runner after the merge are read, none of them taken while the other three repos' PRs run at once
- **THEN** their median is at most 400 s and the p90 of the whole run is at most 20 min
- **proof:** manual (post-merge measurement over 5 PRs; read-only `gh run view` timings)

#### Scenario: No ruleset needs changing
- **WHEN** `gh api repos/Rue-Asha/Rues-Arcade/rulesets/24514889` is read
- **THEN** its rules are `deletion`, `non_fast_forward` and `pull_request` with no `required_status_checks`, so no required check refers to `ci / ci`
- **proof:** manual (read-only API call at Gate 2; S16 does not apply to this repo)

### Requirement: Release workflow
`.github/workflows/release.yml` SHALL run on `v*` tags and publish a GitHub release only for a tag `v<version>` equal to `package.json` `version` whose commit is an ancestor of `origin/main`, and only from a tarball that the same run built and smoke-tested. The job order SHALL be `check-tag`, `build`, `smoke`, `publish`, `bump`. `check-tag` SHALL run `scripts/release/check-tag.sh` and SHALL NOT look for a CI run; no job SHALL need `actions: read`. `publish` SHALL download `release-tarball` from the same run, verify its checksum, attach the tarball, its `.sha256` and a build-provenance attestation, and then push the GHCR image built from the verified tarball. The `bump` job SHALL stay unchanged. The fleet requirements `check-tag gates the release on version and ancestry`, `The release run builds its own tarball on GitHub-hosted` and `publish ships the tarball from the same run` in Homelab-Managment's change `ci-overhaul` (`app-release`) hold the shared text.

#### Scenario: A tag that doesn't match the version fails
- **WHEN** tag `v9.9.9` is pushed and `package.json` `version` is `0.1.0`
- **THEN** `check-tag.sh` exits non-zero naming both versions, and `build`, `smoke`, `publish` and `bump` do not run
- **proof:** unit ("Scenario: A tag that doesn't match the version fails" in `scripts/release.test.ts`)

#### Scenario: A tag on a feature branch fails
- **WHEN** the tag points at a commit that is not an ancestor of `origin/main`
- **THEN** `check-tag.sh` exits non-zero with `<tag> (<sha>) is not on origin/main` and nothing is built or published
- **proof:** unit ("Scenario: A tag on a feature branch fails" in `scripts/release.test.ts`)

#### Scenario: A matching tag on main passes
- **WHEN** the tag equals `v` + the version and the commit is on `origin/main`
- **THEN** `check-tag.sh` exits 0 and `build` starts
- **proof:** unit ("Scenario: A matching tag on main passes" in `scripts/release.test.ts`)

#### Scenario: Release builds its own tarball
- **WHEN** `release.yml` is read
- **THEN** job `build` needs `check-tag`, runs on `ubuntu-24.04`, runs `npm ci`, `npm run package` and `sha256sum -c`, has no `cache:` and uploads `release-tarball`; `publish` needs `build` and `smoke`, downloads `release-tarball` without `run-id`, and builds the image only after the checksum step; the file has no `gh run list`, no `--workflow ci.yml`, no `run-id:` and no `actions: read`
- **proof:** unit ("Scenario: Release builds its own tarball" in `scripts/workflows.test.ts`)

#### Scenario: Release jobs run on GitHub-hosted only
- **WHEN** any job of `release.yml` is read
- **THEN** its `runs-on` is `ubuntu-24.04` (or it is the `bump` reusable call) and nothing references `needs.pick` or `homelab-check`
- **proof:** unit ("Scenario: Release jobs run on GitHub-hosted only" in `scripts/workflows.test.ts`)

#### Scenario: Every setup-node step disables the package-manager cache
- **WHEN** every workflow file under `.github/workflows/` is read, `release.yml` included
- **THEN** each `actions/setup-node` step sets `package-manager-cache: false`, so no build or smoke job restores or saves a cache that could poison the release
- **proof:** unit ("Scenario: Every setup-node step disables the package-manager cache" in `scripts/workflows.test.ts`)

#### Scenario: A failed smoke publishes nothing
- **WHEN** the `smoke` job fails
- **THEN** `publish` and `bump` do not run and no release, image or bump PR appears
- **proof:** unit ("Scenario: Release builds its own tarball" asserts `publish` needs `build` and `smoke`); manual (GitHub `needs` semantics)

#### Scenario: Release publishes the tested tarball
- **WHEN** the version tag is pushed on a merged `main` commit
- **THEN** the release holds the tarball and `.sha256` that the same run's `build` job produced and `smoke` booted, with the image built from it, and the release run contains no gate job
- **proof:** manual (runs on GitHub at the next release; the checksum on the release equals the run's `release-tarball`)

### Requirement: Package script
`npm run package` SHALL build the app and write `dist/rues-arcade-<version>.tgz` plus
`dist/rues-arcade-<version>.tgz.sha256`, the tarball containing a runnable server (build output, migrations,
production `package.json`, lockfile).

#### Scenario: Package produces a verifiable tarball
- **WHEN** `npm run package` runs
- **THEN** `dist/` holds the tgz and a `.sha256` file that `sha256sum -c` accepts
- **proof:** unit

### Requirement: Server runtime configuration
The production server SHALL read `PORT`, `HOST`, `DATABASE_PATH` and `PROTOCOL_HEADER`, create the
database's directory if it is missing, and apply the package's `migrations/` on start whatever its working
directory. `package.json` SHALL declare
`engines.node >=22.18`.

#### Scenario: Missing database directory is created
- **WHEN** the server starts with `DATABASE_PATH` pointing into a directory that does not exist
- **THEN** the directory and database file are created and migrations are applied
- **proof:** unit

#### Scenario: Server starts from any working directory
- **WHEN** the built server is started with a working directory other than the package root
- **THEN** it applies the migrations and `GET /healthz` returns 200
- **proof:** e2e

### Requirement: Health check
`GET /healthz` SHALL return 200 when the database answers a query, and a non-200 status otherwise.

#### Scenario: Healthy server
- **WHEN** `GET /healthz` is requested on a running server with a working database
- **THEN** the response status is 200
- **proof:** e2e

#### Scenario: Unhealthy database
- **WHEN** the database cannot be queried
- **THEN** `GET /healthz` returns a non-200 status
- **proof:** unit

### Requirement: Harness declaration
`AGENTS.md` SHALL contain `## Harness` declaring proof, proof-full, run, package, `ship: merge` and `release: tag`,
followed by the e2e paragraph: the projects and their `@phone`/`@both` tags, the per-worker server fixture with
`.e2e/<port>.db` and the worker counts, CI retries and traces, the proxy header, the `data-hydrated` wait, no fixed
waits (`stays`, `calm`, fake clock then poll), the `@smoke`/`@nightly` tiers and `nightly.yml`, the `component` test
project and the coverage commands. The README SHALL describe the same e2e setup and the coverage commands.

#### Scenario: Harness declared with merge and tag policy
- **WHEN** `AGENTS.md` is read
- **THEN** its `## Harness` section lists `proof`, `proof-full`, `run`, `package`, `ship: merge` and `release: tag`, and the e2e paragraph names the tags, the per-worker fixture, the worker counts, CI retries and traces, the waits, the tiers, the component project and the coverage commands
- **proof:** manual (documentation; checked by reading the file at Gate 2)

### Requirement: Nightly e2e workflow
`.github/workflows/nightly.yml` SHALL run on the cron `47 3 * * *` and on `workflow_dispatch` with `permissions: contents: read`, run the picker first (job `pick`, as in `ci.yml`) and run its one e2e job `nightly-e2e` (`needs: pick`, `if: ${{ !cancelled() }}`) on `${{ fromJSON(needs.pick.outputs.runner || '"ubuntu-24.04"') }}` with `PORT=4700`; that job builds the app and runs every e2e test including `@nightly` with the `list` and `html` reporters, uploading `playwright-report/` and `test-results/` only when it fails. Its actions SHALL be pinned like the other workflows, with `persist-credentials: false` and no cache. A red nightly SHALL only show in the Actions tab: it opens no pull request or issue and blocks no PR.

#### Scenario: Nightly runs every e2e test
- **WHEN** `nightly.yml` is read
- **THEN** it triggers on `schedule` with `47 3 * * *` and on `workflow_dispatch`, its jobs are `pick` and `nightly-e2e`, `nightly-e2e` takes its runner from the pick with the `ubuntu-24.04` fallback and names no fixed label, its e2e step has no `--grep` or `--grep-invert`, and a pinned upload step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A red nightly opens nothing
- **WHEN** `nightly.yml` is read
- **THEN** its workflow-level permission is `contents: read` only, the `pick` job adds `actions: read` for the picker,  no step calls `gh` or an action that opens a pull request or issue, and `ci.yml` does not depend on it
- **proof:** unit

#### Scenario: Nightly ran green once
- **WHEN** `nightly.yml` is dispatched on `main` after the merge
- **THEN** the run finishes green and its e2e step lists the `@nightly` tests as passed
- **proof:** manual (runs on GitHub; `gh workflow run nightly.yml` after the merge, post-merge checklist)

### Requirement: Release runbook
`docs/release.md` SHALL describe how a release is cut (bump the version in the change, merge, tag `v<version>` on the merge commit, `release.yml` `check-tag` → `build` → `smoke` → `publish` → `bump`; no push run, no artifact expiry), name the check `checks / build-and-test`, show the live `main` ruleset (id 24514889, no required checks) and the JSON a later ruleset change would apply (required `checks / build-and-test` and `security-baseline / {workflow-lint,secret-scan,dependency-review}`, `integration_id` 15368; not applied by this change), explain the CI `PORT=4700` pin against the homelab runners' `4173+index` ports and the local `5400+10·n` unit ports, and hold the post-merge checklist with each outward step marked ⚠ and its exact command. The README SHALL link to it.

#### Scenario: Runbook names the new check
- **WHEN** `docs/release.md` is read
- **THEN** its ruleset JSON requires the context `checks / build-and-test` with `integration_id` 15368, its text names `checks / build-and-test` and `PORT=4700`, it names `check-tag`, `build`, `smoke`, `publish` and `bump` in that order, and `ci / ci`, "push run" and artifact expiry appear nowhere
- **proof:** unit

#### Scenario: Runbook lists the post-merge steps
- **WHEN** `docs/release.md` is read
- **THEN** it lists the tag push and release watch, the nightly dispatch, the read-only ruleset check and the 5-PR timing measurement in order, each outward step with ⚠ and its exact command, and no step waits for a push run
- **proof:** manual (documentation; checked by reading the file at Gate 2)

### Requirement: Version 0.7.6
`package.json` and `package-lock.json` SHALL carry version 0.7.6. After the change is merged, tag `v0.7.6` SHALL be
pushed so the release workflow builds, smokes and publishes `rues-arcade-0.7.6.tgz` with its sha256 and the bump job opens the pin PR in
Homelab-Managment.

#### Scenario: Package and lockfile carry 0.7.6
- **WHEN** `package.json` and `package-lock.json` (root and `packages[""]`) are read
- **THEN** all three versions are "0.7.6"
- **proof:** unit

#### Scenario: Release v0.7.6 published
- **WHEN** tag `v0.7.6` is pushed on the merged `main`
- **THEN** the release workflow passes `check-tag`, `build`, `smoke`, `publish` and `bump`, and a GitHub release v0.7.6 holds `rues-arcade-0.7.6.tgz` and its `.sha256`
- **proof:** manual (runs on GitHub after the ship-time tag push; post-merge checklist)

### Requirement: Gate, nightly and release build pin the exact Node version
`gate.yml`, `nightly.yml` and the `build` and `smoke` jobs of `release.yml` SHALL run without a `container:` and set `node-version: 22.24.0` on their SHA-pinned `actions/setup-node` steps, one identical string in all of them; `gate.yml` and `nightly.yml` SHALL keep `npx playwright install chromium` without `--with-deps`. The fleet requirement `App gate and nightly jobs pin the exact Node version` (`ci-fleet`) holds the shared text.

#### Scenario: The Node pin is exact and shared
- **WHEN** `gate.yml`, `nightly.yml` and `release.yml` are read
- **THEN** each `actions/setup-node` step is SHA-pinned and sets `node-version` to `22.24.0`, gate and nightly declare no `container:` and run `npx playwright install chromium` without `--with-deps`, and the job-level `PORT` pin is unchanged
- **proof:** unit

### Requirement: The tarball is smoke-tested before anything is published
`release.yml` SHALL have a job `smoke` (`needs: build`) on `ubuntu-24.04` that downloads `release-tarball` from the same run, verifies its checksum, unpacks it and runs `scripts/release/smoke.sh <unpacked dir>`. The script SHALL start `node build` in that directory with `PORT=3000`, `HOST=127.0.0.1` and `DATABASE_PATH` set to a file in a fresh temp directory (the app's default name `rues-arcade.db` is never relied on), require `GET http://127.0.0.1:3000/healthz` to answer 200 within 60 seconds, stop the server, and on failure exit non-zero after printing the server's log. The fleet requirement `The tarball is smoke-tested before anything is published` (`app-release`) holds the shared text.

#### Scenario: A booting tarball passes the smoke
- **WHEN** `smoke.sh` runs against an unpacked directory whose server answers `/healthz` with 200
- **THEN** it exits 0 and no server process is left running
- **proof:** unit ("Scenario: A booting tarball passes the smoke" in `scripts/release.test.ts`); manual (one local run against the real `npm run package` output on port 5710, recorded in the unit report)

#### Scenario: A server that never comes up fails the smoke
- **WHEN** the server exits early or never answers `/healthz` with 200
- **THEN** `smoke.sh` exits non-zero within the timeout and the output contains the server's log lines
- **proof:** unit ("Scenario: A server that never comes up fails the smoke" in `scripts/release.test.ts`)

#### Scenario: The smoke defaults to port 3000 and a 60 s timeout
- **WHEN** `smoke.sh` runs without `SMOKE_PORT` and `SMOKE_TIMEOUT`
- **THEN** it starts the server with `PORT=3000` and gives up on `/healthz` after 60 seconds (`SMOKE_PORT` and `SMOKE_TIMEOUT` override both, for tests)
- **proof:** unit ("Scenario: The smoke defaults to port 3000 and a 60 s timeout" in `scripts/release.test.ts`)

#### Scenario: The database path is always explicit
- **WHEN** `smoke.sh` starts the server
- **THEN** `DATABASE_PATH` points into a fresh temp directory
- **proof:** unit ("Scenario: The database path is always explicit" in `scripts/release.test.ts`)

### Requirement: Dependabot proposes grouped action updates monthly
`.github/dependabot.yml` SHALL have exactly one `updates` entry, `package-ecosystem: github-actions` on `/`, `interval: monthly`, with one group matching every update (`patterns: ["*"]`), and no `npm` entry; npm security fixes keep arriving through automated security updates. The fleet requirement `Dependabot proposes action updates monthly and npm security fixes only` (`ci-fleet`) holds the shared text.

#### Scenario: One grouped monthly actions entry
- **WHEN** `.github/dependabot.yml` is read
- **THEN** it has one `updates` entry for `github-actions`, `interval: monthly`, one group with `patterns: ["*"]`, and no `npm` entry
- **proof:** unit

